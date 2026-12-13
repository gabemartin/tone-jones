/**
 * Shared by brief.ts and save.ts. Loads the app's own modules (server/tone-spec, server/cache) so an
 * in-editor import uses the same prompt, schema, cache key and storage as POST /api/tone.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { CacheEntry, Part, ToneRequest, ToneResult } from "../../../../shared/types.ts";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
// server/cache.ts resolves `.cache/tones` against the working directory.
process.chdir(ROOT);

const load = <T>(rel: string): Promise<T> => import(pathToFileURL(path.join(ROOT, rel)).href);

export const spec = await load<typeof import("../../../../server/tone-spec.ts")>("server/tone-spec.ts");
export const cache = await load<typeof import("../../../../server/cache.ts")>("server/cache.ts");
export const instruments = await load<typeof import("../../../../shared/instruments.ts")>("shared/instruments.ts");
export const parts = await load<typeof import("../../../../shared/parts.ts")>("shared/parts.ts");
const { toGearProfile } = await load<typeof import("../../../../shared/gear.ts")>("shared/gear.ts");
const { loadGear } = await load<typeof import("../../../../server/gear-store.ts")>("server/gear-store.ts");
/** The gear saved in My gear (.cache/gear.json), or the defaults: what the home page sends. */
export const CURRENT_GEAR = toGearProfile(await loadGear());
export const stabilizer = await load<typeof import("../../../../server/stabilize.ts")>("server/stabilize.ts");

export const DRAFTS = path.join(ROOT, ".cache/drafts");
export const draftPaths = (key: string) => ({
  request: path.join(DRAFTS, `${key}.request.json`),
  result: path.join(DRAFTS, `${key}.json`),
});

export type Kind = "new" | "refresh" | "context";
export interface DraftRequest {
  kind: Kind;
  request: ToneRequest;
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

export async function writeJson(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2));
}

/** Newest saved entry for this song and part, any gear: what the browser's Refresh button re-sends. */
export async function latestFor(song: string, artist: string, part: Part = "bass"): Promise<CacheEntry | null> {
  // Match on slugs and the part, not a key prefix: "artist--song--" is also the start of every guitar key for that song.
  const same = (e: CacheEntry) => parts.partOf(e.request) === part && slug(e.request.song) === slug(song) && slug(e.request.artist) === slug(artist);
  return (await cache.listCached()).find(same) ?? null;
}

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
};

const typeOk = (type: string, v: unknown) =>
  type === "array" ? Array.isArray(v)
  : type === "object" ? !!v && typeof v === "object" && !Array.isArray(v)
  : type === "integer" ? Number.isInteger(v)
  : typeof v === type;

/** The subset of JSON Schema that SUBMIT_TOOL uses. Unknown keys are reported, not rejected. */
export function checkSchema(schema: Schema, v: unknown, at: string, errors: string[], warnings: string[]) {
  if (schema.type && !typeOk(schema.type, v)) {
    errors.push(`${at}: expected ${schema.type}, got ${v === null ? "null" : Array.isArray(v) ? "array" : typeof v}`);
    return;
  }
  if (schema.enum && !schema.enum.includes(v)) errors.push(`${at}: ${JSON.stringify(v)} is not one of ${JSON.stringify(schema.enum)}`);
  if (typeof v === "number" && schema.minimum !== undefined && v < schema.minimum) errors.push(`${at}: ${v} is below ${schema.minimum}`);
  if (typeof v === "string" && schema.minLength !== undefined && v.trim().length < schema.minLength) errors.push(`${at}: empty`);
  if (Array.isArray(v)) {
    if (schema.minItems !== undefined && v.length < schema.minItems) errors.push(`${at}: needs at least ${schema.minItems} items`);
    if (schema.maxItems !== undefined && v.length > schema.maxItems) errors.push(`${at}: allows at most ${schema.maxItems} items`);
    if (schema.items) v.forEach((item, i) => checkSchema(schema.items!, item, `${at}[${i}]`, errors, warnings));
  }
  if (schema.type === "object" && v && typeof v === "object") {
    const obj = v as Record<string, unknown>;
    for (const k of schema.required ?? []) if (!(k in obj)) errors.push(`${at}.${k}: missing`);
    for (const [k, val] of Object.entries(obj)) {
      const sub = schema.properties?.[k];
      if (sub) checkSchema(sub, val, `${at}.${k}`, errors, warnings);
      else if (schema.properties) warnings.push(`${at}.${k}: not in the schema`);
    }
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Rules the prompt states that the schema can't express. */
export function checkRules(r: ToneResult, req: ToneRequest, errors: string[], warnings: string[]) {
  const part = parts.partOf(req);
  const family = parts.familyOf(part);
  const familyId = parts.PARTS[part].family;
  const { noun, plural, keys } = family;
  const owned = parts.instrumentsFor(req.gear, part);
  const view = parts.instrumentView({ ...r, part });
  const n = Array.isArray(r.sources) ? r.sources.length : 0;
  const idx = (at: string, i: unknown) => {
    if (i == null) return;
    if (!Number.isInteger(i) || (i as number) < 1 || (i as number) > n) errors.push(`${at}: source ${i} does not exist (${n} sources)`);
  };
  const knob = (at: string, k: any) => {
    if (!k || typeof k !== "object") return;
    const [lo, hi] = k.unit === "clock" ? [1, 12] : [0, 10];
    for (const end of ["from", "to"]) if (typeof k[end] === "number" && (k[end] < lo || k[end] > hi)) errors.push(`${at}.${end}: ${k[end]} is outside ${lo}-${hi} for unit '${k.unit}'`);
  };

  idx("tuningSource", r.tuningSource);
  idx(`setup.${keys.bestSource}`, view.bestSource);
  if (view.best && !/^\s*\d/.test(view.best)) warnings.push(`setup.${keys.best}: should start with the ${noun}'s number from the gear list`);

  const list = view.listed ? view.instruments : [];
  const at = keys.settings;
  if (list.length !== owned.length) errors.push(`${at}: ${list.length} entries, the user owns ${owned.length} ${plural}`);
  list.forEach((b, i) => {
    const controls = Array.isArray(b?.controls) ? b.controls : [];
    // The UI picks the layout by control names. Accept that when it fits exactly; otherwise judge by the instrument's name.
    const names = controls.map((c) => norm(c.control ?? ""));
    const byControls = instruments.layoutForControls(b.name, controls.map((c) => c.control ?? ""), familyId);
    const exact = !!byControls && byControls.controls.length === names.length && byControls.controls.every((c) => names.includes(norm(c.name)));
    const layout = exact ? byControls : instruments.layoutFor(b.name, familyId) ?? byControls;
    if (!layout) {
      warnings.push(`${at}[${i}] "${b.name}": no known control layout, controls not checked`);
    } else {
      const want = layout.controls.map((c) => c.name);
      for (const c of controls) if (!want.some((w) => norm(w) === norm(c.control ?? ""))) errors.push(`${at}[${i}] "${b.name}": "${c.control}" is not a ${layout.label} control (${want.join(", ")})`);
      for (const w of want) if (!controls.some((c) => norm(c.control ?? "") === norm(w))) errors.push(`${at}[${i}] "${b.name}": missing control "${w}"`);
      for (const c of controls) {
        const def = layout.controls.find((d) => norm(d.name) === norm(c.control ?? ""));
        if (def?.kind === "selector" && (c.position === undefined || c.position > def.labels!.length)) errors.push(`${at}[${i}].${c.control}: needs a position 1-${def.labels!.length}`);
        if (def?.kind === "knob" && !c.knob) errors.push(`${at}[${i}].${c.control}: needs a knob`);
      }
    }
    controls.forEach((c, j) => {
      idx(`${at}[${i}].controls[${j}].source`, c.source);
      knob(`${at}[${i}].controls[${j}].knob`, c.knob);
    });
  });

  (Array.isArray(r.quickDial) ? r.quickDial : []).forEach((q, i) => {
    idx(`quickDial[${i}].source`, q.source);
    knob(`quickDial[${i}].knob`, q.knob);
    if (q.knob && q.value) warnings.push(`quickDial[${i}]: has both knob and value; the prompt says omit value when knob is set`);
  });

  const gb = r.garageband as any;
  if (gb && typeof gb === "object") {
    for (const k of ["gain", "master"]) knob(`garageband.${k}`, gb[k]);
    for (const k of ["bass", "mid", "treble"]) knob(`garageband.eq.${k}`, gb.eq?.[k]);
    for (const k of ["comp", "gain"]) knob(`garageband.compressor.${k}`, gb.compressor?.[k]);
    for (const [k, v] of Object.entries(gb.documented ?? {})) idx(`garageband.documented.${k}`, v);
    if (Array.isArray(gb.graphicEq?.bands) && gb.graphicEq.bands.some((d: number) => Math.abs(d) > 12)) errors.push("garageband.graphicEq.bands: keep within ±12 dB");
    if (typeof gb.directBox === "number" && (gb.directBox < 0 || gb.directBox > 100)) errors.push("garageband.directBox: 0-100");
  }

  const ad = r.ampDesigner as any;
  if (ad && typeof ad === "object") {
    for (const k of ["gain", "bass", "mids", "treble", "presence", "master", "output"]) knob(`ampDesigner.${k}`, ad[k]);
    knob("ampDesigner.reverb.level", ad.reverb?.level);
    for (const k of ["depth", "speed"]) knob(`ampDesigner.fx.${k}`, ad.fx?.[k]);
    for (const [k, v] of Object.entries(ad.documented ?? {})) idx(`ampDesigner.documented.${k}`, v);
  }
  (Array.isArray(r.pedalboard) ? r.pedalboard : []).forEach((p, i) => {
    idx(`pedalboard[${i}].source`, p.source);
    (p.controls ?? []).forEach((c, j) => {
      idx(`pedalboard[${i}].controls[${j}].source`, c.source);
      knob(`pedalboard[${i}].controls[${j}].knob`, c.knob);
    });
  });

  if (family.altAmp && req.gear.altAmp && !r.altAmp) warnings.push(`altAmp: missing, the gear lists ${req.gear.altAmp}`);
  (r.altAmp?.rows ?? []).forEach((row, i) => {
    idx(`altAmp.rows[${i}].source`, row.source);
    knob(`altAmp.rows[${i}].knob`, row.knob);
  });

  (Array.isArray(r.sources) ? r.sources : []).forEach((s, i) => {
    if (typeof s?.url === "string" && !/^https?:\/\//.test(s.url) && s.url !== "#context") errors.push(`sources[${i}].url: must be http(s) or "#context"`);
  });
  if (!req.context?.trim() && r.sources?.some((s) => s.url === "#context")) errors.push(`sources: cites "#context" but the request has no pasted context`);
}

export function validate(r: ToneResult, req: ToneRequest) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const part = parts.partOf(req);
  checkSchema(spec.submitTool(part).input_schema as Schema, r, "result", errors, warnings);
  if (!spec.complete(r, part)) errors.push("complete(): fails the server's completeness check");
  checkRules(r, req, errors, warnings);
  return { errors, warnings };
}
