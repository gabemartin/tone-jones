import { mkdir } from "node:fs/promises";
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import type { Source, ToneRequest, ToneResult } from "../shared/types.js";
import { deleteCached, getCached, listCached, putCached, seedFromFixtures, updateCached } from "./cache.js";
import { contextBlocks } from "./context.js";
import { searchImages } from "./images.js";
import { stabilize } from "./stabilize.js";
import { anchor, complete, malformedHint, MAX_SEARCHES, prompt, submitTool, SUBMIT_TOOL_NAME } from "./tone-spec.js";
import { isPart, partOf, PARTS } from "../shared/parts.js";
import { loadGear, saveGear } from "./gear-store.js";
import { fetchImage, saveUpload, storeImage, UPLOAD_DIR } from "./uploads.js";

const MISSING_KEY =
  "No ANTHROPIC_API_KEY set. Add one to .env (see README) or import songs with the tone-jones-import skill.";

let anthropicClient: Anthropic | null = null;

function anthropic(): Anthropic {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) throw new Error(MISSING_KEY);
  anthropicClient ??= new Anthropic({ apiKey: key });
  return anthropicClient;
}

const MODEL = "claude-sonnet-5-5";

// USD per million tokens for claude-sonnet-5-5; web search is billed per search ($10 per 1,000).
const PRICE = { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1, search: 0.01 };

type Tally = { calls: number; input: number; output: number; cacheWrite: number; cacheRead: number; searches: number };
const newTally = (): Tally => ({ calls: 0, input: 0, output: 0, cacheWrite: 0, cacheRead: 0, searches: 0 });

function addUsage(t: Tally, u: Anthropic.Usage) {
  t.calls++;
  t.input += u.input_tokens;
  t.output += u.output_tokens;
  t.cacheWrite += u.cache_creation_input_tokens ?? 0;
  t.cacheRead += u.cache_read_input_tokens ?? 0;
  t.searches += u.server_tool_use?.web_search_requests ?? 0;
}

const costOf = (t: Tally) =>
  (t.input * PRICE.input + t.output * PRICE.output + t.cacheWrite * PRICE.cacheWrite + t.cacheRead * PRICE.cacheRead) / 1e6 +
  t.searches * PRICE.search;

function logUsage(label: string, t: Tally) {
  console.log(
    `[usage] ${label}: ${t.calls} call(s), ${t.input} in / ${t.output} out tokens` +
      (t.cacheWrite || t.cacheRead ? `, cache ${t.cacheWrite} write / ${t.cacheRead} read` : "") +
      `, ${t.searches} search(es), $${costOf(t).toFixed(4)}`,
  );
}

await seedFromFixtures();
await mkdir(UPLOAD_DIR, { recursive: true });
const app = express();
app.use(express.json({ limit: "5mb" }));

app.post(
  "/api/uploads",
  express.raw({ type: ["image/*", "application/octet-stream"], limit: "25mb" }),
  async (req, res) => {
    try {
      res.json(await saveUpload(req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    }
  },
);
app.use("/api/uploads", express.static(UPLOAD_DIR, { maxAge: "1y", immutable: true }));

app.get("/api/gear", async (_req, res) => {
  res.json(await loadGear());
});

app.put("/api/gear", async (req, res) => {
  const gear = await saveGear(req.body);
  if (typeof gear === "string") {
    res.status(400).json({ error: gear });
    return;
  }
  res.json(gear);
});

app.get("/api/tones", async (_req, res) => {
  res.json(await listCached());
});

/** Every web search result in a response, cited or not, so the song's source library can keep them. */
function searchResults(msg: Anthropic.Message): Source[] {
  return msg.content.flatMap((b) =>
    b.type === "web_search_tool_result" && Array.isArray(b.content)
      ? b.content.filter((r) => r.type === "web_search_result" && r.url).map((r) => ({ title: r.title || r.url, url: r.url }))
      : [],
  );
}

type Attempt = { result?: ToneResult; found: Source[]; stop_reason?: string | null; cost: number };

const findSubmit = (msg: Anthropic.Message) =>
  msg.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === SUBMIT_TOOL_NAME);

async function generate(
  body: ToneRequest,
  prev?: ToneResult,
  kind: "new" | "refresh" | "context" = prev ? "refresh" : "new",
  library: Source[] = [],
): Promise<Attempt> {
  const label = `${kind} ${PARTS[partOf(body)].label.toLowerCase()} "${body.song}" by ${body.artist}`;
  const tally = newTally();
  try {
    return await attempt(body, tally, prev, library);
  } finally {
    logUsage(label, tally);
  }
}

async function attempt(body: ToneRequest, tally: Tally, prev?: ToneResult, library: Source[] = []): Promise<Attempt> {
  const part = partOf(body);
  const tool = submitTool(part);
  const content: Anthropic.ContentBlockParam[] = [{ type: "text", text: prompt(body) }, ...(await contextBlocks(body.context))];
  if (prev) content.push({ type: "text", text: anchor(prev, part, library) });
  const messages: Anthropic.MessageParam[] = [{ role: "user", content }];
  let msg = await anthropic().messages.create({
    model: MODEL,
    max_tokens: 4096,
    tools: [{ type: "web_search_20250305", name: "web_search", max_uses: MAX_SEARCHES }, tool],
    messages,
  });
  addUsage(tally, msg.usage);
  const found = searchResults(msg);
  let block = findSubmit(msg);
  if (block && complete(block.input as ToneResult, part)) return { result: block.input as ToneResult, found, cost: costOf(tally) };
  console.warn("incomplete tone attempt 1", msg.stop_reason, JSON.stringify(block?.input ?? msg.content.map((c) => c.type)).slice(0, 800));

  // The model occasionally emits malformed tool input. Retry in the same conversation (keeping the
  // research already done) with only the submit tool (no further searching).
  messages.push({ role: "assistant", content: msg.content });
  const fix = malformedHint(part);
  messages.push({
    role: "user",
    content: block
      ? [{ type: "tool_result", tool_use_id: block.id, is_error: true, content: fix }]
      : fix,
  });
  msg = await anthropic().messages.create({
    model: MODEL,
    max_tokens: 4096,
    tools: [tool],
    messages,
  });
  addUsage(tally, msg.usage);
  block = findSubmit(msg);
  if (block && complete(block.input as ToneResult, part)) return { result: block.input as ToneResult, found, cost: costOf(tally) };
  console.warn("incomplete tone attempt 2", msg.stop_reason, JSON.stringify(block?.input ?? msg.content.map((c) => c.type)).slice(0, 800));
  return { found, stop_reason: msg.stop_reason, cost: costOf(tally) };
}

app.post("/api/tone", async (req, res) => {
  const { refresh, ...body } = req.body as ToneRequest & { refresh?: boolean };
  if (!body?.song || !body?.artist) {
    res.status(400).json({ error: "song and artist are required" });
    return;
  }
  if (body.part !== undefined && !isPart(body.part)) {
    res.status(400).json({ error: `part must be one of ${Object.keys(PARTS).join(", ")}` });
    return;
  }
  const hit = await getCached(body);
  const contextChanged = !!hit && (hit.request.context ?? "") !== (body.context ?? "");
  if (hit && !refresh && !contextChanged) {
    res.set("X-Cache", "HIT").json(hit.result);
    return;
  }
  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    res.status(503).json({ error: MISSING_KEY });
    return;
  }
  try {
    const kind = !hit ? "new" : refresh ? "refresh" : "context";
    const { result, found, stop_reason, cost } = await generate(body, hit?.result, kind, hit?.library);
    res.set("X-Cost-USD", cost.toFixed(4));
    if (!result) {
      res.status(502).json({ error: "Model returned incomplete settings — try again", stop_reason });
      return;
    }
    // Refresh keeps every setting the new answer doesn't cite a source for, so two refreshes agree.
    let saved = result;
    if (kind === "refresh" && hit) {
      const { result: merged, changed } = stabilize(hit.result, result, partOf(body));
      saved = merged;
      console.log(`[refresh] "${body.song}": ${changed.length ? `changed with a source: ${changed.join("; ")}` : "no sourced changes, kept the previous settings"}`);
    }
    await putCached(body, saved, found);
    res.set("X-Cache", "MISS").json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
});

app.get("/api/cache", async (_req, res) => {
  res.json(await listCached());
});

app.delete("/api/cache/:key", async (req, res) => {
  await deleteCached(req.params.key);
  res.status(204).end();
});

app.get("/api/images/search", async (req, res) => {
  const song = String(req.query.song ?? "").trim();
  const artist = String(req.query.artist ?? "").trim();
  if (!song || !artist) {
    res.status(400).json({ error: "song and artist are required" });
    return;
  }
  res.json(await searchImages(song, artist));
});

function oneKey(key: string | string[] | undefined) {
  const value = Array.isArray(key) ? key[0] : key;
  return value && /^[a-z0-9-]+$/.test(value) ? value : null;
}

app.put("/api/cache/:key/image", async (req, res) => {
  const key = oneKey(req.params.key);
  const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!key) {
    res.status(400).json({ error: "Invalid tone" });
    return;
  }
  if (!url) {
    res.status(400).json({ error: "url is required" });
    return;
  }
  try {
    const stored = await storeImage(await fetchImage(url));
    const source = typeof req.body?.source === "string" && req.body.source.trim() ? req.body.source.trim() : "URL";
    const entry = await updateCached(key, { image: { ...stored, source, sourceUrl: url } });
    if (!entry) {
      res.status(404).json({ error: "Tone not found" });
      return;
    }
    res.json(entry);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not save image" });
  }
});

app.delete("/api/cache/:key/image", async (req, res) => {
  const key = oneKey(req.params.key);
  if (!key) {
    res.status(400).json({ error: "Invalid tone" });
    return;
  }
  const entry = await updateCached(key, { image: undefined });
  if (!entry) {
    res.status(404).json({ error: "Tone not found" });
    return;
  }
  res.json(entry);
});

const port = Number(process.env.PORT ?? 8787);
const host = "127.0.0.1";
app.listen(port, host, () => console.log(`API on http://${host}:${port}`));
