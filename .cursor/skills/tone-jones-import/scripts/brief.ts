/**
 * Step 1 of an in-editor import. Decides new / refresh / context / already-saved exactly like
 * POST /api/tone, prints the prompt and tool schema the API would send, and saves the request
 * for save.ts.
 *
 *   npx tsx .cursor/skills/tone-jones-import/scripts/brief.ts "<song>" "<artist>" [--part bass|rhythm|lead] [--refresh] [--context <file.html>]
 *
 * Exit codes: 0 = brief printed, 3 = already saved (nothing to do), 2 = bad arguments.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ToneRequest } from "../../../../shared/types.ts";
import { cache, CURRENT_GEAR, DRAFTS, draftPaths, latestFor, parts, spec, writeJson, type DraftRequest, type Kind } from "./lib.ts";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const contextFile = opt("--context");
const partArg = opt("--part") ?? parts.DEFAULT_PART;
const [song, artist] = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--context" && args[i - 1] !== "--part");
const refresh = flag("--refresh");

if (!song?.trim() || !artist?.trim() || !parts.isPart(partArg)) {
  console.error(`Usage: brief.ts "<song>" "<artist>" [--part ${parts.PART_IDS.join("|")}] [--refresh] [--context <file.html>]`);
  process.exit(2);
}
const part = partArg;

// Refresh re-sends the saved request (its gear and context); a new search uses the gear from My gear, as the home page does.
const saved = refresh ? await latestFor(song.trim(), artist.trim(), part) : null;
if (refresh && !saved) {
  console.error(`Nothing saved for the ${part} part of "${song}" by ${artist} to refresh. Run without --refresh.`);
  process.exit(2);
}
const request: ToneRequest = saved
  ? { ...saved.request }
  : { song: song.trim(), artist: artist.trim(), ...parts.partField(part), gear: CURRENT_GEAR, context: "" };
if (contextFile) request.context = await readFile(path.resolve(contextFile), "utf8");

const hit = await cache.getCached(request);
const contextChanged = !!hit && (hit.request.context ?? "") !== (request.context ?? "");
const key = cache.cacheKey(request);

if (hit && !refresh && !contextChanged) {
  console.log(`ALREADY SAVED: ${key}\nThe browser would return this entry without calling the API. Re-run with --refresh to redo it.`);
  process.exit(3);
}

const kind: Kind = !hit ? "new" : refresh ? "refresh" : "context";
await writeJson(draftPaths(key).request, { kind, request } satisfies DraftRequest);

const out: string[] = [];
out.push(`KIND: ${kind}`, `PART: ${part}`, `KEY: ${key}`, `WRITE RESULT TO: ${path.relative(process.cwd(), draftPaths(key).result)}`, `MAX WEB SEARCHES: ${spec.MAX_SEARCHES}`, "");
out.push("===== PROMPT (identical to the API's user message) =====", spec.prompt(request));

let images = 0;
for (const block of await (await import("../../../../server/context.ts")).contextBlocks(request.context)) {
  if (block.type === "text") out.push(block.text);
  else if (block.type === "image" && block.source.type === "base64") {
    images += 1;
    const file = path.join(DRAFTS, `${key}.context-${images}.webp`);
    await writeFile(file, Buffer.from(block.source.data, "base64"));
    out.push(`(image: read ${path.relative(process.cwd(), file)})`);
  }
}
if (hit) out.push(spec.anchor(hit.result, part, hit.library));

const tool = spec.submitTool(part);
out.push(
  "",
  `===== ${tool.name} input schema ("Finish by calling ${tool.name}" = write this JSON object to the result path above) =====`,
  JSON.stringify(tool.input_schema, null, 2),
);
console.log(out.join("\n"));
