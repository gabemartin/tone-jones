/**
 * Refresh must not reshuffle a tone. The anchor prompt asks the model to keep the previous answer,
 * but it doesn't always listen, so this enforces it in code: a setting only changes on Refresh when
 * the new answer cites a source for it. Everything else (inferred values, the best bass, tuning) is
 * carried over from the previous answer. Shared by POST /api/tone and the import skill's save.ts.
 */
import type { BassSettings, GBControl, GarageBandAmp, SettingRow, Source, ToneResult } from "../shared/types.js";
import { layoutForControls } from "../shared/basses.js";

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

export function stabilize(prev: ToneResult, next: ToneResult): Stabilized {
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

  // Best bass and its pickup notes.
  const setup = clone(prev.setup);
  const bassSrc = cited(next.setup?.bestBassSource);
  if (bassSrc && next.setup) {
    if (norm(next.setup.bestBass) !== norm(prev.setup.bestBass)) changed.push("best bass");
    setup.bestBass = next.setup.bestBass;
    setup.pickupsAndTone = next.setup.pickupsAndTone;
    setup.bestBassSource = bassSrc;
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

  // Per-bass controls.
  const prevBasses = [prev.bassSettings ?? []].flat();
  const nextBasses = [next.bassSettings ?? []].flat();
  let bassSettings: BassSettings[] | undefined;
  if (!prevBasses.length) bassSettings = clone(nextBasses);
  else {
    // Two basses can share a name (a P and a P/J are both "Fender Precision Bass"), so pair them by
    // name plus how many control names they share, each previous bass used once.
    const ctrlNames = (b: BassSettings) => new Set(b.controls.map((c) => norm(c.control)));
    const pairs = new Map<BassSettings, BassSettings>();
    const used = new Set<BassSettings>();
    for (const nb of nextBasses) {
      const names = ctrlNames(nb);
      let best: BassSettings | undefined;
      let bestScore = -1;
      for (const pb of prevBasses) {
        if (used.has(pb) || norm(pb.bass) !== norm(nb.bass)) continue;
        const score = [...ctrlNames(pb)].filter((n) => names.has(n)).length;
        if (score > bestScore) [best, bestScore] = [pb, score];
      }
      if (best) {
        pairs.set(nb, best);
        used.add(best);
      }
    }
    const order = (b: BassSettings) => {
      const pb = pairs.get(b);
      return pb ? prevBasses.indexOf(pb) : prevBasses.length;
    };
    // Keep the previous order (best bass first) unless the best bass itself changed with a source.
    const list = bassSrc ? nextBasses : [...nextBasses].sort((a, b) => order(a) - order(b));
    bassSettings = list.map((nb) => {
      const pb = pairs.get(nb);
      if (!pb) return clone(nb);
      // The bass's real controls are authoritative; previous order first, then any it lacked.
      const layout = layoutForControls(nb.bass, nb.controls.map((c) => c.control));
      const all = [...pb.controls, ...nb.controls].map((c) => c.control);
      const onBass = layout ? all.filter((n) => layout.controls.some((lc) => norm(lc.name) === norm(n))) : all;
      const names = [...new Map([...onBass, ...(layout?.controls.map((c) => c.name) ?? [])].map((n) => [norm(n), n])).values()];
      let anyChange = false;
      const controls = names
        .map((name) => {
          const n = nb.controls.find((c) => norm(c.control) === norm(name));
          const p = pb.controls.find((c) => norm(c.control) === norm(name));
          const src = cited(n?.source);
          if (n && src) {
            const out = { ...clone(n), source: src };
            if (!same(dial(p), dial(out))) {
              changed.push(`${nb.bass}: ${name}`);
              anyChange = true;
            }
            return out;
          }
          if (p) return clone(p);
          return n ? clone(n) : null;
        })
        .filter((c): c is BassSettings["controls"][number] => c !== null);
      return { bass: pb.bass, fit: anyChange ? nb.fit ?? pb.fit : pb.fit ?? nb.fit, controls };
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

  // GarageBand: control by control, only documented controls may change.
  let garageband: GarageBandAmp | undefined;
  if (!prev.garageband || prev.garageband.derived) garageband = clone(next.garageband);
  else {
    garageband = clone(prev.garageband);
    const ngb = next.garageband;
    for (const c of Object.keys(GB_PATHS) as GBControl[]) {
      const src = cited(ngb?.documented?.[c]);
      if (!ngb || !src) continue;
      const paths = GB_PATHS[c];
      if (!paths.every((p) => same(getPath(garageband, p), getPath(ngb, p)))) changed.push(`GarageBand: ${c}`);
      for (const p of paths) setPath(garageband, p, getPath(ngb, p), ngb);
      garageband.documented = { ...garageband.documented, [c]: src };
      if (ngb.why?.[c]) garageband.why = { ...garageband.why, [c]: ngb.why[c] };
    }
  }

  // Prose follows the settings: only rewritten when something actually changed.
  const moved = changed.length > 0;
  const result: ToneResult = {
    song: prev.song,
    artist: prev.artist,
    summary: moved ? next.summary || prev.summary : prev.summary,
    ...((moved ? next.caveat : prev.caveat) ? { caveat: moved ? next.caveat : prev.caveat } : {}),
    setup: { ...setup, dampingAndTechnique: moved ? next.setup?.dampingAndTechnique || setup.dampingAndTechnique : setup.dampingAndTechnique },
    ...(bassSettings?.length ? { bassSettings } : {}),
    quickDial,
    ...(garageband ? { garageband } : {}),
    ...(altAmp ? { altAmp } : {}),
    sources,
    ...(tuning ? { tuning } : {}),
    ...(tuningSource ? { tuningSource } : {}),
  };
  return { result, changed };
}
