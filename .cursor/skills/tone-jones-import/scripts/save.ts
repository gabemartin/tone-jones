/**
 * Step 2 of an in-editor import. Validates the draft against the API's tool schema, the server's
 * completeness check and the prompt's rules, then stores it with the server's own putCached().
 *
 *   npx tsx .cursor/skills/tone-jones-import/scripts/save.ts <key> [--dry-run]
 *   npx tsx .cursor/skills/tone-jones-import/scripts/save.ts --audit      # check every saved entry, write nothing
 *
 * Exit code 1 when there are errors; nothing is written in that case.
 */
import { stat } from "node:fs/promises";
import path from "node:path";
import type { ToneResult } from "../../../../shared/types.ts";
import { cache, draftPaths, lookup, parts, readJson, stabilizer, validate, type DraftRequest } from "./lib.ts";

const args = process.argv.slice(2);
const report = (label: string, { errors, warnings }: { errors: string[]; warnings: string[] }) => {
  console.log(`${label}: ${errors.length} error(s), ${warnings.length} warning(s)`);
  for (const e of errors) console.log(`  ERROR ${e}`);
  for (const w of warnings) console.log(`  warn  ${w}`);
};

if (args.includes("--audit")) {
  let bad = 0;
  for (const entry of await cache.listCached()) {
    const v = validate(entry.result, entry.request);
    if (v.errors.length) bad += 1;
    report(entry.key, v);
  }
  process.exit(bad ? 1 : 0);
}

const key = args.find((a) => !a.startsWith("--"));
if (!key) {
  console.error("Usage: save.ts <key> [--dry-run] | save.ts --audit");
  process.exit(2);
}

const paths = draftPaths(key);
if (!(await stat(paths.request).catch(() => null))) {
  console.error(`No brief for ${key}. Run brief.ts first.`);
  process.exit(2);
}
const { kind, request, prevKey } = await readJson<DraftRequest>(paths.request);
const result = await readJson<ToneResult>(paths.result).catch((err) => {
  console.error(`Could not read ${path.relative(process.cwd(), paths.result)}: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});

if (cache.cacheKey(request) !== key) {
  console.error(`Key mismatch: the brief's request hashes to ${cache.cacheKey(request)}. Re-run brief.ts.`);
  process.exit(1);
}

const v = validate(result, request);
report(key, v);
if (v.errors.length) process.exit(1);
if (args.includes("--dry-run")) process.exit(0);

// Same as the Refresh button: settings only change where the new answer cites a source (or a newly
// added instrument is the better match). An entry carried over from older gear is replaced.
const prev = prevKey ? (await cache.listCached()).find((e) => e.key === prevKey) : undefined;
let toSave = result;
if (prev && lookup.isAnchored(kind)) {
  const { result: merged, changed } = stabilizer.stabilize(prev.result, result, parts.partOf(request));
  toSave = merged;
  console.log(changed.length ? `${kind.toUpperCase()}: changed: ${changed.join("; ")}` : `${kind.toUpperCase()}: no sourced changes; kept the previous settings`);
}

const entry = await cache.putCached(request, toSave, [], prev && prev.key !== key ? prev : undefined);
console.log(`SAVED (${kind}): .cache/tones/${entry.key}.json${entry.image ? " (kept existing image)" : ""}`);
console.log(`Open: http://localhost:5173/#/song/${entry.key}`);
