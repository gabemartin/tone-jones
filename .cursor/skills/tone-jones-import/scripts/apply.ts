/**
 * Apply a change set an agent sent back for the research brief (format `tonejones.changes`, see
 * shared/agent-brief.ts). Paste the agent's whole reply into a file; the JSON block is found in it.
 *
 *   npm run apply -- reply.md [--dry-run]     validate, then save gear, gear sets and tones
 *   npm run apply -- --gear-sets              list saved gear sets
 *   npm run apply -- --use-gear-set <id>      make a saved gear set the current gear (the old one is kept as a set)
 *
 * Everything is checked before anything is written: one bad change and nothing is saved. Tones go through
 * the same checks and refresh merge as the import skill (an uncited change to a saved setting is
 * reverted), so a pasted answer can't do more than the app's own lookup could.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CacheEntry, Source, ToneRequest, ToneResult } from "../../../../shared/types.ts";
import type { Gear, Instrument } from "../../../../shared/gear.ts";
import type { Change, ChangeSet, LayoutProposal } from "../../../../shared/agent-brief.ts";
// lib.ts moves to the repo root and loads the app's modules (cache, lookup, stabilize, validation).
import { cache, DRAFTS, lookup, parts, ROOT, stabilizer, validate, writeJson } from "./lib.ts";

const gearMod = await import("../../../../shared/gear.ts");
const { loadGear, saveGear } = await import("../../../../server/gear-store.ts");
const { LAYOUTS } = await import("../../../../shared/instruments.ts");
const brief = await import("../../../../shared/agent-brief.ts");

const SETS = path.join(ROOT, ".cache/gear-sets");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

interface GearSetFile { id: string; label: string; notes?: string; savedAt: string; gear: Gear }

const fail = (lines: string[]) => {
  console.error(`Nothing was saved. ${lines.length} problem(s):`);
  for (const l of lines) console.error(`  ERROR ${l}`);
  process.exit(1);
};

// ---- Gear sets ---------------------------------------------------------------------------------

async function listSets(): Promise<GearSetFile[]> {
  const names = (await readdir(SETS).catch(() => [] as string[])).filter((n) => n.endsWith(".json"));
  return Promise.all(names.map(async (n) => JSON.parse(await readFile(path.join(SETS, n), "utf8")) as GearSetFile));
}

async function writeSet(set: GearSetFile) {
  await mkdir(SETS, { recursive: true });
  await writeFile(path.join(SETS, `${set.id}.json`), JSON.stringify(set, null, 2));
}

if (args.includes("--gear-sets")) {
  const sets = await listSets();
  if (!sets.length) console.log("No gear sets saved. Add one with an addGearSet change.");
  for (const s of sets) console.log(`${s.id}: ${s.label} (${s.gear.instruments.length} instruments; rig: ${s.gear.rig})`);
  process.exit(0);
}

const useSet = opt("--use-gear-set");
if (useSet) {
  const set = (await listSets()).find((s) => s.id === useSet);
  if (!set) fail([`No gear set "${useSet}". Run with --gear-sets to list them.`]);
  const current = await loadGear();
  const backupId = `before-${slug(useSet)}-${new Date().toISOString().slice(0, 10)}`;
  const saved = await saveGear(set!.gear);
  if (typeof saved === "string") fail([saved]);
  await writeSet({ id: backupId, label: `Gear before switching to ${set!.label}`, savedAt: new Date().toISOString(), gear: current });
  console.log(`Now using "${set!.label}". The previous gear is saved as gear set "${backupId}".`);
  console.log("Tone keys follow the gear, so songs look up again (carrying the old answer over) the next time you open them.");
  process.exit(0);
}

// ---- Read the change set -----------------------------------------------------------------------

const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  console.error("Usage: npm run apply -- <reply.md|changes.json> [--dry-run] | --gear-sets | --use-gear-set <id>");
  process.exit(2);
}
const text = file === "-" ? await new Response(process.stdin as unknown as ReadableStream).text() : await readFile(path.resolve(file), "utf8");

/** The change set from a raw JSON file or the first fenced block in a reply that holds one. */
function extract(raw: string): ChangeSet | null {
  const candidates = [raw, ...[...raw.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)].map((m) => m[1])];
  for (const c of candidates) {
    try {
      const v = JSON.parse(c.trim());
      if (v && v.format === brief.CHANGES_FORMAT) return v as ChangeSet;
    } catch {
      /* not this one */
    }
  }
  return null;
}

const set = extract(text);
if (!set) fail([`No ${brief.CHANGES_FORMAT} JSON found in ${file}. Paste the agent's whole reply, or just its JSON block.`]);
if (set!.version !== brief.CHANGES_VERSION) fail([`Change set version ${set!.version}; this app reads version ${brief.CHANGES_VERSION}.`]);
if (!Array.isArray(set!.changes) || !set!.changes.length) fail(["The change set has no changes."]);
const changes = set!.changes as Change[];

// ---- Gear operations, in memory ----------------------------------------------------------------

const errors: string[] = [];
const notes: string[] = [];
const gear: Gear = structuredClone(await loadGear());
const gearSets: GearSetFile[] = [];
let gearChanged = false;
const FIELDS = new Set(gearMod.INSTRUMENT_FIELDS.map((f) => f.key as string));

/** Keep only known string fields. */
const fieldsOf = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o ?? {}).filter(([k, v]) => FIELDS.has(k) && typeof v === "string")) as Partial<Instrument>;

const proposalText = (p: LayoutProposal) => p.controls.map((c) => (c.kind === "selector" && c.labels?.length ? `${c.name} (${c.labels.length}-way: ${c.labels.join(", ")})` : c.name)).join(", ");

changes.forEach((c, i) => {
  const at = `changes[${i}] ${c.op}`;
  switch (c.op) {
    case "addInstrument": {
      const raw = c.instrument ?? {};
      const family = raw.family;
      if (!family || !(family in parts.FAMILIES)) return errors.push(`${at}: family must be one of ${Object.keys(parts.FAMILIES).join(", ")}`);
      const inst: Instrument = { id: "", family: family as Instrument["family"], make: "", model: "", pickups: "", layout: "", ...fieldsOf(raw) };
      const known = LAYOUTS.filter((l) => l.family === family).map((l) => l.label);
      if (inst.layout !== gearMod.CUSTOM_LAYOUT && !known.includes(inst.layout)) {
        if (!c.layoutProposal) return errors.push(`${at}: layout "${inst.layout}" isn't one of ${known.join(", ")}; use "${gearMod.CUSTOM_LAYOUT}" with controls, or send a layoutProposal`);
        inst.layout = gearMod.CUSTOM_LAYOUT;
      }
      if (inst.layout === gearMod.CUSTOM_LAYOUT && !inst.controls?.trim() && c.layoutProposal) inst.controls = proposalText(c.layoutProposal);
      const base = slug(raw.id || `${inst.make} ${inst.model}`) || "instrument";
      let id = base;
      for (let n = 2; gear.instruments.some((x) => x.id === id); n++) id = `${base}-${n}`;
      inst.id = id;
      const problems = gearMod.instrumentErrors(inst, true);
      if (problems.length) return errors.push(`${at} "${gearMod.instrumentName(inst)}": ${problems.join("; ")}`);
      gear.instruments.push(inst);
      gearChanged = true;
      notes.push(`Added ${inst.family} "${gearMod.instrumentName(inst)}" as id "${id}" (layout: ${inst.layout}).`);
      if (c.layoutProposal) notes.push(`  It has no drawn control plate yet. To add one, put this layout in shared/instruments.ts:\n${JSON.stringify(c.layoutProposal, null, 2)}`);
      if (c.look) notes.push(`  To draw it, add this look to shared/my-instruments.ts (check it against shared/instrument-spec.ts):\n${JSON.stringify({ family, layout: c.layoutProposal?.label ?? inst.layout, ...c.look }, null, 2)}`);
      return;
    }
    case "updateInstrument": {
      const inst = gear.instruments.find((x) => x.id === c.id);
      if (!inst) return errors.push(`${at}: no instrument with id "${c.id}" (ids: ${gear.instruments.map((x) => x.id).join(", ")})`);
      Object.assign(inst, fieldsOf(c.set));
      const problems = gearMod.instrumentErrors(inst, false);
      if (problems.length) return errors.push(`${at} "${c.id}": ${problems.join("; ")}`);
      gearChanged = true;
      notes.push(`Updated "${c.id}": ${Object.keys(fieldsOf(c.set)).join(", ") || "nothing"}.`);
      return;
    }
    case "removeInstrument": {
      const before = gear.instruments.length;
      gear.instruments = gear.instruments.filter((x) => x.id !== c.id);
      if (gear.instruments.length === before) return errors.push(`${at}: no instrument with id "${c.id}"`);
      gearChanged = true;
      notes.push(`Removed "${c.id}".`);
      return;
    }
    case "setRig": {
      if (typeof c.rig === "string") {
        if (!c.rig.trim()) return errors.push(`${at}: rig can't be empty`);
        gear.rig = c.rig.trim();
      }
      if (typeof c.altAmp === "string") gear.altAmp = c.altAmp.trim() || undefined;
      gearChanged = true;
      notes.push(`Rig: ${gear.rig}${gear.altAmp ? `; alt amp: ${gear.altAmp}` : ""}.`);
      return;
    }
    case "addGearSet": {
      const parsed = gearMod.parseGear(c.gear);
      if (!parsed || !parsed.rig.trim()) return errors.push(`${at}: gear needs an instruments array and a rig`);
      for (const inst of parsed.instruments) {
        const problems = gearMod.instrumentErrors(inst, false);
        if (problems.length) errors.push(`${at} "${gearMod.instrumentName(inst)}": ${problems.join("; ")}`);
      }
      const id = slug(c.id || c.label || "");
      if (!id || !c.label?.trim()) return errors.push(`${at}: needs an id and a label`);
      gearSets.push({ id, label: c.label.trim(), ...(c.notes ? { notes: c.notes } : {}), savedAt: new Date().toISOString(), gear: parsed });
      notes.push(`Gear set "${id}" (${c.label}): ${parsed.instruments.length} instruments. Switch to it with: npm run apply -- --use-gear-set ${id}`);
      return;
    }
    case "upsertTone":
      return;
    default:
      errors.push(`${at}: unknown op`);
  }
});

const profile = gearMod.toGearProfile(gear);

// ---- Tones -------------------------------------------------------------------------------------

interface PlannedTone { request: ToneRequest; result: ToneResult; library: Source[]; plan: Awaited<ReturnType<typeof lookup.planLookup>> }
const tones: PlannedTone[] = [];

for (const [i, c] of changes.entries()) {
  if (c.op !== "upsertTone") continue;
  const at = `changes[${i}] upsertTone`;
  const part = c.request?.part ?? parts.DEFAULT_PART;
  if (!parts.isPart(part)) { errors.push(`${at}: part must be one of ${parts.PART_IDS.join(", ")}`); continue; }
  if (!c.request?.song?.trim() || !c.request?.artist?.trim()) { errors.push(`${at}: request needs song and artist`); continue; }
  const saved = await lookup.latestForSong({ song: c.request.song, artist: c.request.artist, ...parts.partField(part) });
  // Same song, part and context as the saved entry, with the gear as it will be after this change set.
  const request: ToneRequest = saved
    ? { ...saved.request, gear: profile }
    : { song: c.request.song.trim(), artist: c.request.artist.trim(), ...parts.partField(part), gear: profile, context: "" };
  const result = c.result as unknown as ToneResult;
  const v = validate(result, request);
  const label = `${at} "${request.song}" (${part})`;
  errors.push(...v.errors.map((e) => `${label}: ${e}`));
  for (const w of v.warnings.filter((w) => !w.startsWith("result.realRig"))) console.log(`  warn  ${label}: ${w}`);
  const library = (Array.isArray(c.library) ? c.library : []).filter((s) => s?.url && s?.title && /^https?:\/\//.test(s.url));
  tones.push({ request, result, library, plan: await lookup.planLookup(request, true) });
}

// The brief asks for at least MIN_SOURCES; say so, but let the owner decide.
for (const t of tones) {
  const n = new Set([...(t.result.sources ?? []), ...t.library].map((s) => s.url)).size;
  if (n < brief.MIN_SOURCES) console.log(`  warn  "${t.request.song}": only ${n} source(s); the brief asks for at least ${brief.MIN_SOURCES}`);
}

if (errors.length) fail(errors);

console.log(`Change set OK: ${set!.summary ?? ""}`);
for (const n of notes) console.log(n);
for (const t of tones) console.log(`Tone "${t.request.song}" (${parts.partOf(t.request)}): ${t.plan.kind}, key ${t.plan.key}`);
if (dryRun) {
  console.log("Dry run: nothing saved.");
  process.exit(0);
}

// ---- Write -------------------------------------------------------------------------------------

await writeJson(path.join(DRAFTS, `applied-${new Date().toISOString().replace(/[:.]/g, "-")}.json`), set);

if (gearChanged) {
  const saved = await saveGear(gear);
  if (typeof saved === "string") fail([saved]);
  console.log("SAVED gear: .cache/gear.json");
}
for (const s of gearSets) {
  await writeSet(s);
  console.log(`SAVED gear set: .cache/gear-sets/${s.id}.json`);
}

/** Re-point realRig source indexes from the agent's numbering to the merged source list. */
function carryRealRig(merged: ToneResult, sent: ToneResult): ToneResult {
  if (merged.realRig?.length || !sent.realRig?.length) return merged;
  const at = (n?: number) => {
    const url = typeof n === "number" ? sent.sources?.[n - 1]?.url : undefined;
    const i = url ? merged.sources.findIndex((s) => s.url === url) : -1;
    return i >= 0 ? i + 1 : undefined;
  };
  return { ...merged, realRig: sent.realRig.map(({ source, ...g }) => ({ ...g, ...(at(source) ? { source: at(source) } : {}) })) };
}

for (const { request, result, library, plan } of tones) {
  let toSave = result;
  if (plan.prev && plan.kind !== "new") {
    const { result: merged, changed } = stabilizer.stabilize(plan.prev.result, result, parts.partOf(request));
    toSave = carryRealRig(merged, result);
    console.log(`  ${request.song}: ${changed.length ? `changed: ${changed.join("; ")}` : "no sourced changes; kept the previous settings"}`);
  }
  const entry: CacheEntry = await cache.putCached(request, toSave, library, lookup.replaces(plan));
  console.log(`SAVED tone: .cache/tones/${entry.key}.json  (open http://localhost:5173/#/song/${entry.key})`);
}
if (tones.length) console.log("To publish: npm run export:catalog, then commit web/public/catalog/ and web/public/agent/.");
