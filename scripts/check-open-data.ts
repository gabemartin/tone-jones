/**
 * Checks the open data the site publishes (shared/open-data.ts): every file is built, every JSON file
 * parses, and every tone in web/public/catalog/tones.json matches the public schemas. Run it after
 * changing the tool schema, gear fields or layouts, and before publishing.
 *
 *   npm run check:open
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { OPEN_PATHS, agentPrompt, openDataFiles, ASK_KINDS } from "../shared/open-data.js";
import { DEFAULT_SETUP } from "../shared/default-gear.js";
import { PART_IDS, partOf } from "../shared/parts.js";
import type { CacheEntry } from "../shared/types.js";

type Schema = {
  type?: string;
  enum?: readonly unknown[];
  required?: readonly string[];
  properties?: Record<string, Schema>;
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  minimum?: number;
  minLength?: number;
  pattern?: string;
  anyOf?: Schema[];
  $ref?: string;
};

const root = path.resolve(import.meta.dirname, "..");
const files = openDataFiles();
const errors: string[] = [];

const typeOk = (type: string, v: unknown) =>
  type === "array" ? Array.isArray(v)
  : type === "object" ? !!v && typeof v === "object" && !Array.isArray(v)
  : type === "integer" ? Number.isInteger(v)
  : typeof v === type;

/** The JSON Schema subset the public schemas use. Returns problems; empty when the value fits. */
function check(schema: Schema, v: unknown, at: string, refs: Record<string, Schema>): string[] {
  if (schema.$ref) return check(refs[schema.$ref] ?? {}, v, at, refs);
  if (schema.anyOf) {
    const tries = schema.anyOf.map((s) => check(s, v, at, refs));
    return tries.some((t) => t.length === 0) ? [] : tries.sort((a, b) => a.length - b.length)[0];
  }
  if (schema.type && !typeOk(schema.type, v)) return [`${at}: expected ${schema.type}, got ${v === null ? "null" : Array.isArray(v) ? "array" : typeof v}`];
  const out: string[] = [];
  if (schema.enum && !schema.enum.includes(v)) out.push(`${at}: ${JSON.stringify(v)} is not one of ${JSON.stringify(schema.enum)}`);
  if (typeof v === "number" && schema.minimum !== undefined && v < schema.minimum) out.push(`${at}: ${v} < ${schema.minimum}`);
  if (typeof v === "string" && schema.minLength && v.length < schema.minLength) out.push(`${at}: empty`);
  if (typeof v === "string" && schema.pattern && !new RegExp(schema.pattern).test(v)) out.push(`${at}: doesn't match ${schema.pattern}`);
  if (Array.isArray(v)) {
    if (schema.minItems !== undefined && v.length < schema.minItems) out.push(`${at}: fewer than ${schema.minItems} items`);
    if (schema.maxItems !== undefined && v.length > schema.maxItems) out.push(`${at}: more than ${schema.maxItems} items`);
    if (schema.items) v.forEach((item, i) => out.push(...check(schema.items!, item, `${at}[${i}]`, refs)));
  } else if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const k of schema.required ?? []) if (o[k] === undefined) out.push(`${at}.${k}: missing`);
    for (const [k, s] of Object.entries(schema.properties ?? {})) if (o[k] !== undefined && o[k] !== null) out.push(...check(s, o[k], `${at}.${k}`, refs));
  }
  return out;
}

// 1. Every file is there, and the JSON ones parse.
const parsed: Record<string, Schema> = {};
for (const [p, body] of Object.entries(files)) {
  if (!body.trim()) errors.push(`${p}: empty`);
  if (p.endsWith(".json")) {
    try {
      parsed[p] = JSON.parse(body);
    } catch (err) {
      errors.push(`${p}: ${err instanceof Error ? err.message : err}`);
    }
  }
}
const refs = Object.fromEntries(Object.entries(parsed).map(([, s]) => [(s as { $id?: string }).$id ?? "", s]));

// 2. Every prompt builds and carries its schema.
for (const { value: kind } of ASK_KINDS) {
  const text = agentPrompt({ kind, gear: DEFAULT_SETUP });
  if (!text.includes("```json")) errors.push(`prompt (${kind}): no schema block`);
}

// 3. The default gear fits the gear schema.
errors.push(...check(parsed[OPEN_PATHS.gearSchema], DEFAULT_SETUP, "default gear", refs));

// 4. Every published tone fits the entry schema and its part's result schema.
const catalog = JSON.parse(await readFile(path.join(root, "web/public", OPEN_PATHS.catalog), "utf8")) as CacheEntry[];
let bad = 0;
for (const entry of catalog) {
  const part = partOf(entry.request);
  const problems = [
    ...check(parsed[OPEN_PATHS.entrySchema], { ...entry, result: {} }, entry.key, refs).filter((e) => !e.includes(".result")),
    ...check(parsed[OPEN_PATHS.resultSchema(part)], entry.result, `${entry.key}.result`, refs),
  ];
  if (problems.length) bad += 1;
  errors.push(...problems);
}

for (const e of errors) console.log(`ERROR ${e}`);
console.log(`Open data: ${Object.keys(files).length} files, ${PART_IDS.length} result schemas, ${catalog.length} catalog tones checked, ${bad} with problems, ${errors.length} error(s).`);
process.exit(errors.length ? 1 : 0);
