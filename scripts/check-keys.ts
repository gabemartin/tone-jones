/**
 * Guard for the cache key: every fixture's file name must equal cacheKey(request). Bass fixtures are
 * also checked with guitars added to the gear: guitar gear must never rename saved bass entries.
 *
 *   npm run check:keys
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cacheKey } from "../server/cache.js";
import { partOf } from "../shared/parts.js";
import type { ToneRequest } from "../shared/types.js";

const dir = path.resolve("fixtures");
const names = (await readdir(dir)).filter((n) => n.endsWith(".json"));
let bad = 0;
for (const name of names) {
  const { request } = JSON.parse(await readFile(path.join(dir, name), "utf8")) as { request: ToneRequest };
  const want = name.replace(/\.json$/, "");
  const variants = partOf(request) === "bass" ? [request, { ...request, gear: { ...request.gear, guitars: ["Any guitar"] } }] : [request];
  for (const req of variants) {
    const got = cacheKey(req);
    if (got !== want) {
      bad++;
      console.error(`MISMATCH ${name}: cacheKey gives ${got}${req === request ? "" : " (with guitars in gear)"}`);
    }
  }
}
console.log(`${names.length} fixtures, ${bad} mismatch(es)`);
process.exit(bad ? 1 : 0);
