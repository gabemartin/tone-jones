/**
 * Refresh must not reshuffle a tone. The anchor prompt asks the model to keep the previous answer,
 * but it doesn't always listen, so this enforces it in code: a setting only changes on Refresh when
 * the new answer cites a source for it. Everything else (inferred values, the best instrument, tuning) is
 * carried over from the previous answer. Shared by POST /api/tone and the import skill's save.ts.
 */
import type { ControlSetting, GBControl, SettingRow, Source, ToneResult } from "../shared/types.js";
import { layoutForControls } from "../shared/instruments.js";
import { familyOf, partOf, PARTS, type Part } from "../shared/parts.js";
import { AD_CONTROLS, type AdControl, type PedalSetting } from "../shared/garageband-guitar.js";

const norm = (s: string | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** JSON with sorted keys, so {from, to, unit} and {unit, from, to} compare equal. */
const canon = (v: unknown): string =>
  v == null ? "null" : Array.isArray(v) ? `[${v.map(canon).join(",")}]` : typeof v === "object"
    ? `{${Object.keys(v).filter((k) => (v as any)[k] !== undefined).sort().map((k) => `${k}:${canon((v as any)[k])}`).join(",")}}`
    : JSON.stringify(v);
const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));
export const urlKey = (s: Source) =>
  s.url === "#context" ? `#context:${norm(s.title)}` : s.url.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[/#?]+$/, "");

/** Old list first, in order, then anything new; duplicates (same URL) dropped. */
export function mergeSources(...lists: (Source[] | undefined)[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const s of lists.flat()) {
    if (!s?.url || !s.title) continue;
    const k = urlKey(s);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ title: s.title, url: s.url });
  }
  return out;
}

/** GarageBand control -> where its value lives on GarageBandAmp. */
const GB_PATHS: Record<GBControl, string[][]> = {
  amp: [["amp"]],
  cabinet: [["cabinet"]],
  mic: [["mic"]],
  channel: [["channel"]],
  bright: [["bright"]],
  gain: [["gain"]],
  eq: [["eq", "on"]],
  bass: [["eq", "bass"]],
  mid: [["eq", "mid"]],
  treble: [["eq", "treble"]],
  low: [["eq", "low"]],
  midFreq: [["eq", "midFreq"]],
  high: [["eq", "high"]],
  graphicEq: [["graphicEq"]],
  compressor: [["compressor", "on"]],
  comp: [["compressor", "comp"]],
  compGain: [["compressor", "gain"]],
  compMode: [["compressor", "mode"]],
  master: [["master"]],
  blend: [["directBox"]],
  diBoost: [["di", "boost"]],
  diHfCut: [["di", "hfCut"]],
  diTone: [["di", "tone"], ["di", "toneOn"]],
};

/** Amp Designer control -> where its value lives (reverb and fx move as a whole). */
const AD_PATHS = Object.fromEntries(AD_CONTROLS.map((c) => [c, [[c]]])) as Record<AdControl, string[][]>;

/** One owned instrument under neutral names; `name` is the family's item field (bass, guitar). */
interface Owned { name: string; fit?: string; controls: ControlSetting[] }

/** A plug-in that marks cited controls in a `documented` map. */
type Documented = { documented?: Partial<Record<string, number>>; why?: Partial<Record<string, string>>; derived?: boolean };

function getPath(obj: any, path: string[]) {
  return path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function setPath(target: any, path: string[], value: unknown, from: any) {
  let o = target;
  for (let i = 0; i < path.length - 1; i++) {
    const k = path[i];
    if (o[k] == null || typeof o[k] !== "object") {
      // A new group (eq, compressor, di): bring its on/off along so the control isn't orphaned.
      const src = getPath(from, path.slice(0, i + 1));
      o[k] = src && typeof src === "object" && "on" in src ? { on: src.on } : {};
    }
    o = o[k];
  }
  const last = path[path.length - 1];
  if (value === undefined) delete o[last];
  else o[last] = clone(value);
}

export interface Stabilized {
  result: ToneResult;
  /** Settings that changed because the new answer cited a source for them. */
  changed: string[];
}

export function stabilize(prev: ToneResult, next: ToneResult, part: Part = partOf(prev)): Stabilized {
  const changed: string[] = [];

  // Sources: the previous list keeps its numbering; new ones are appended.
  const sources: Source[] = clone(prev.sources ?? []);
  const nextMap = new Map<number, number>();
  (next.sources ?? []).forEach((s, i) => {
    if (!s?.url) return;
    let at = sources.findIndex((p) => urlKey(p) === urlKey(s));
    if (at < 0) at = sources.push(clone(s)) - 1;
    nextMap.set(i + 1, at + 1);
  });
  /** The new answer's source for a setting, renumbered; undefined when it gives none (= inferred). */
  const cited = (n: number | undefined) => (typeof n === "number" ? nextMap.get(n) : undefined);
  const same = (a: unknown, b: unknown) => canon(a) === canon(b);
  /** Compare what you'd dial, ignoring the why text and citation. */
  const dial = (r: { knob?: unknown; position?: number; value?: string } | undefined) => [r?.knob, r?.position, r?.value?.trim()];

  const family = familyOf(part);
  const { keys, noun } = family;
  const field = <T>(r: ToneResult, k: string) => (r as unknown as Record<string, T | undefined>)[k];

  // Best instrument and its pickup notes.
  const setup = clone(prev.setup) as Record<string, unknown>;
  const nextSetup = next.setup as Record<string, unknown> | undefined;
  const bestSrc = cited(nextSetup?.[keys.bestSource] as number | undefined);
  // Per-instrument controls, read under neutral names.
  const owned = (r: ToneResult): Owned[] =>
    [field<Record<string, unknown>[] | Record<string, unknown>>(r, keys.settings) ?? []].flat().map((o) => ({ name: String(o[keys.item] ?? ""), fit: o.fit as string | undefined, controls: (o.controls as ControlSetting[]) ?? [] }));
  const prevOwned = owned(prev);
  const nextOwned = owned(next);
  // An instrument the previous answer didn't list (added to the gear since) may take over as best
  // without a source: it wasn't there to compare against.
  const isNew = (b: Owned) => !prevOwned.some((pb) => norm(pb.name) === norm(b.name));
  const newBest = prevOwned.length > 0 && nextOwned[0] && isNew(nextOwned[0]) && norm(nextSetup?.[keys.best] as string).includes(norm(nextOwned[0].name)) ? nextOwned[0] : undefined;
  if ((bestSrc || newBest) && nextSetup) {
    if (norm(nextSetup[keys.best] as string) !== norm(setup[keys.best] as string)) changed.push(newBest ? `best ${noun}: ${newBest.name} (new)` : `best ${noun}`);
    setup[keys.best] = nextSetup[keys.best];
    setup.pickupsAndTone = nextSetup.pickupsAndTone;
    if (bestSrc) setup[keys.bestSource] = bestSrc;
    else delete setup[keys.bestSource];
  }

  // Tuning.
  let tuning = prev.tuning ?? next.tuning;
  let tuningSource = prev.tuningSource;
  const tSrc = cited(next.tuningSource);
  if (tSrc && next.tuning) {
    if (norm(next.tuning) !== norm(prev.tuning)) changed.push("tuning");
    tuning = next.tuning;
    tuningSource = tSrc;
  }

  const mergeControls = (pc: ControlSetting[], nc: ControlSetting[], names: string[], label: string) => {
    let anyChange = false;
    const controls = names
      .map((name) => {
        const n = nc.find((c) => norm(c.control) === norm(name));
        const p = pc.find((c) => norm(c.control) === norm(name));
        const src = cited(n?.source);
        if (n && src) {
          const out = { ...clone(n), source: src };
          if (!same(dial(p), dial(out))) {
            changed.push(`${label}: ${name}`);
            anyChange = true;
          }
          return out;
        }
        if (p) return clone(p);
        return n ? clone(n) : null;
      })
      .filter((c): c is ControlSetting => c !== null);
    return { controls, anyChange };
  };
  let instruments: Owned[] | undefined;
  if (!prevOwned.length) instruments = clone(nextOwned);
  else {
    // Two instruments can share a name (a P and a P/J are both "Fender Precision Bass"), so pair them by
    // name plus how many control names they share, each previous instrument used once.
    const ctrlNames = (b: Owned) => new Set(b.controls.map((c) => norm(c.control)));
    const pairs = new Map<Owned, Owned>();
    const used = new Set<Owned>();
    for (const nb of nextOwned) {
      const names = ctrlNames(nb);
      let best: Owned | undefined;
      let bestScore = -1;
      for (const pb of prevOwned) {
        if (used.has(pb) || norm(pb.name) !== norm(nb.name)) continue;
        const score = [...ctrlNames(pb)].filter((n) => names.has(n)).length;
        if (score > bestScore) [best, bestScore] = [pb, score];
      }
      if (best) {
        pairs.set(nb, best);
        used.add(best);
      }
    }
    const order = (b: Owned) => {
      const pb = pairs.get(b);
      return pb ? prevOwned.indexOf(pb) : prevOwned.length;
    };
    // Keep the previous order (best instrument first) unless the best instrument itself changed with a source.
    // A new instrument that took over as best leads, then the previous order.
    const list = bestSrc ? nextOwned : [...nextOwned].sort((a, b) => (b === newBest ? 1 : 0) - (a === newBest ? 1 : 0) || order(a) - order(b));
    instruments = list.map((nb) => {
      const pb = pairs.get(nb);
      if (!pb) return clone(nb);
      // The instrument's real controls are authoritative; previous order first, then any it lacked.
      const layout = layoutForControls(nb.name, nb.controls.map((c) => c.control), PARTS[part].family);
      const all = [...pb.controls, ...nb.controls].map((c) => c.control);
      const onIt = layout ? all.filter((n) => layout.controls.some((lc) => norm(lc.name) === norm(n))) : all;
      const names = [...new Map([...onIt, ...(layout?.controls.map((c) => c.name) ?? [])].map((n) => [norm(n), n])).values()];
      const { controls, anyChange } = mergeControls(pb.controls, nb.controls, names, nb.name);
      return { name: pb.name, fit: anyChange ? nb.fit ?? pb.fit : pb.fit ?? nb.fit, controls };
    });
  }

  // Rows keyed by name: quick dial and the alternate amp.
  function mergeRows<R extends { parameter: string; source?: number; knob?: unknown; value?: string }>(prevRows: R[], nextRows: R[], key: (r: R) => string, label: string): R[] {
    if (!prevRows.length) return clone(nextRows);
    const out = prevRows.map((p) => {
      const n = nextRows.find((r) => key(r) === key(p));
      const src = cited(n?.source);
      if (!n || !src) return clone(p);
      const row = { ...clone(n), source: src };
      if (!same(dial(p), dial(row))) changed.push(`${label}: ${p.parameter}`);
      return row;
    });
    for (const n of nextRows) {
      const src = cited(n.source);
      if (src && !prevRows.some((p) => key(p) === key(n))) {
        out.push({ ...clone(n), source: src });
        changed.push(`${label}: ${n.parameter}`);
      }
    }
    return out;
  }
  const quickDial = mergeRows<SettingRow>(prev.quickDial ?? [], next.quickDial ?? [], (r) => `${norm(r.section)}|${norm(r.parameter)}`, "quick dial");
  const altAmp = prev.altAmp
    ? { ...clone(prev.altAmp), rows: mergeRows(prev.altAmp.rows ?? [], next.altAmp?.rows ?? [], (r) => norm(r.parameter), prev.altAmp.name) }
    : clone(next.altAmp);

  // Plug-ins with a documented map (Bass Amp Designer, Amp Designer): only documented controls may change.
  function mergeDocumented<T extends Documented>(p: T | undefined, n: T | undefined, paths: Record<string, string[][]>, label: string): T | undefined {
    if (!p || p.derived) return clone(n);
    const out = clone(p);
    for (const c of Object.keys(paths)) {
      const src = cited(n?.documented?.[c]);
      if (!n || !src) continue;
      if (!paths[c].every((path) => same(getPath(out, path), getPath(n, path)))) changed.push(`${label}: ${c}`);
      for (const path of paths[c]) setPath(out, path, getPath(n, path), n);
      out.documented = { ...out.documented, [c]: src };
      if (n.why?.[c]) out.why = { ...out.why, [c]: n.why[c] };
    }
    return out;
  }
  const garageband = mergeDocumented(prev.garageband, next.garageband, GB_PATHS, "GarageBand");
  const ampDesigner = mergeDocumented(prev.ampDesigner, next.ampDesigner, AD_PATHS, "Amp Designer");

  // Pedalboard: keep the previous pedals; a cited control changes, a cited new pedal is added.
  let pedalboard: PedalSetting[] | undefined;
  if (!prev.pedalboard) pedalboard = clone(next.pedalboard);
  else {
    pedalboard = prev.pedalboard.map((pp) => {
      const np = next.pedalboard?.find((p) => norm(p.pedal) === norm(pp.pedal));
      if (!np) return clone(pp);
      const names = [...new Map([...pp.controls, ...np.controls].map((c) => [norm(c.control), c.control])).values()];
      const { controls } = mergeControls(pp.controls, np.controls, names, pp.pedal);
      return { ...clone(pp), controls };
    });
    for (const np of next.pedalboard ?? []) {
      const src = cited(np.source);
      if (src && !pedalboard.some((p) => norm(p.pedal) === norm(np.pedal))) {
        pedalboard.push({ ...clone(np), source: src, controls: np.controls.map((c) => ({ ...clone(c), source: cited(c.source) })) });
        changed.push(`Pedalboard: ${np.pedal}`);
      }
    }
  }

  // Prose follows the settings: only rewritten when something actually changed.
  const moved = changed.length > 0;
  const result: ToneResult = {
    song: prev.song,
    artist: prev.artist,
    ...(prev.part ?? next.part ? { part: prev.part ?? next.part } : {}),
    summary: moved ? next.summary || prev.summary : prev.summary,
    ...((moved ? next.caveat : prev.caveat) ? { caveat: moved ? next.caveat : prev.caveat } : {}),
    setup: { ...setup, [keys.technique]: (moved && nextSetup?.[keys.technique]) || setup[keys.technique] } as ToneResult["setup"],
    ...(instruments?.length ? { [keys.settings]: instruments.map(({ name, ...rest }) => ({ [keys.item]: name, ...rest })) } : {}),
    quickDial,
    ...(garageband ? { garageband } : {}),
    ...(ampDesigner ? { ampDesigner } : {}),
    ...(pedalboard ? { pedalboard } : {}),
    ...(altAmp ? { altAmp } : {}),
    // Curated by hand for now: Refresh keeps it as is.
    ...(prev.realRig ? { realRig: clone(prev.realRig) } : {}),
    sources,
    ...(tuning ? { tuning } : {}),
    ...(tuningSource ? { tuningSource } : {}),
  };
  return { result, changed };
}
