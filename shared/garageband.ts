import { knobRange, type Knob } from "./knob.js";
import { GB_EQ_BANDS, type GarageBandAmp, type GBControl, type SettingRow, type ToneResult } from "./types.js";
import type { Row } from "./garageband-guitar.js";

/** GarageBand knobs read 0–10; convert any knob (clock or ten) to that scale. */
export function toTen(k: Knob): Knob {
  if (k.unit === "ten") return k;
  const { t0, t1 } = knobRange(k);
  const r = (t: number) => Math.round(t * 20) / 2; // nearest 0.5
  return { unit: "ten", from: r(t0), to: r(t1) };
}

/** Names as GarageBand's Amp, Model and Cabinet pop-up menus print them. */
const MENU_NAMES: Record<string, string> = {
  "Flip Top Amp": "Flip-Top Amp",
  'Modern 1x15"': 'Modern 15"',
  'Modern 1x10"': 'Modern 10"',
  'Modern 1x6"': 'Modern 6"',
  "Modern 3 Way": "Modern Distant",
  "Direct (PowerAmp Out)": "Direct PowerAmp",
  "Direct (PreAmp Out)": "Direct PreAmp",
};
export const menuName = (v?: string) => (v ? (MENU_NAMES[v] ?? v) : undefined);

type GBAmpName = NonNullable<GarageBandAmp["amp"]>;
type GBCabinet = NonNullable<GarageBandAmp["cabinet"]>;

/** The cabinet and mic each choice in the Model pop-up loads. */
export const GB_MODELS: Record<GBAmpName, { cabinet: GBCabinet; mic: NonNullable<GarageBandAmp["mic"]> }> = {
  "Classic Amp": { cabinet: 'Classic 8x10"', mic: "Dynamic 421" },
  "Flip Top Amp": { cabinet: 'Flip Top 1x15"', mic: "Condenser 87" },
  "Modern Amp": { cabinet: 'Modern 1x15"', mic: "Dynamic 20" },
};

/** What the Model pop-up reads: the amp's name while it sits on its own cabinet, otherwise "Customized". */
export const modelName = (gb: GarageBandAmp) =>
  gb.directBox === 100 ? "Direct Box" : gb.amp && gb.cabinet === GB_MODELS[gb.amp].cabinet ? menuName(gb.amp)! : "Customized";

export interface GBPatch {
  name: string;
  category: string;
  amp: GBAmpName;
  cabinet: GBCabinet;
  gain: number;
  treble: number;
  directBox: number;
}

/** GarageBand's Library bass patches and what each loads into Bass Amp Designer, read from the app's patch files. */
export const GB_PATCHES: GBPatch[] = [
  { name: "60's Combo", category: "05 Clean Bass", amp: "Flip Top Amp", cabinet: 'Flip Top 1x15"', gain: 6.5, treble: 5.5, directBox: 50 },
  { name: "Big Stack", category: "05 Clean Bass", amp: "Classic Amp", cabinet: 'Classic 8x10"', gain: 5.4, treble: 5, directBox: 50 },
  { name: "Modern Stack", category: "05 Clean Bass", amp: "Classic Amp", cabinet: 'Classic 8x10"', gain: 6.9, treble: 7.1, directBox: 33 },
  { name: "Hi-Fi DI", category: "05 Clean Bass", amp: "Classic Amp", cabinet: "Direct (PowerAmp Out)", gain: 5.6, treble: 9.1, directBox: 100 },
  { name: "Pick Brightener", category: "05 Clean Bass", amp: "Modern Amp", cabinet: 'Modern 1x10"', gain: 4.3, treble: 4.9, directBox: 51 },
  { name: "Sub Station", category: "05 Clean Bass", amp: "Modern Amp", cabinet: 'Modern 1x15"', gain: 5.5, treble: 5, directBox: 50 },
];

const mid = (k?: Knob) => (k ? (({ from, to }) => (from + to) / 2)(toTen(k)) : undefined);

/** The Library patch closest to these settings, and the pop-up menus still to change after loading it. */
export function startingPatch(gb: GarageBandAmp): { patch: GBPatch; change: { menu: "Amp" | "Cabinet"; to: string }[] } | undefined {
  if (!gb.amp && gb.directBox === undefined) return;
  const allDi = (gb.directBox ?? 0) >= 90;
  const pool = allDi ? GB_PATCHES.filter((p) => p.directBox === 100) : GB_PATCHES.filter((p) => p.directBox < 100 && (!gb.amp || p.amp === gb.amp));
  const gain = mid(gb.gain);
  const treble = mid(gb.eq?.treble);
  const cost = (p: GBPatch) =>
    (gb.cabinet && p.cabinet !== gb.cabinet ? 10 : 0) + (gain === undefined ? 0 : Math.abs(p.gain - gain)) + (treble === undefined ? 0 : Math.abs(p.treble - treble));
  const patch = [...pool].sort((a, b) => cost(a) - cost(b))[0];
  if (!patch) return;
  const change: { menu: "Amp" | "Cabinet"; to: string }[] = [];
  if (!allDi && gb.amp && gb.amp !== patch.amp) change.push({ menu: "Amp", to: menuName(gb.amp)! });
  if (!allDi && gb.cabinet && gb.cabinet !== patch.cabinet) change.push({ menu: "Cabinet", to: menuName(gb.cabinet)! });
  return { patch, change };
}

/** Settings on the instrument itself (tone knob, pickups) belong with the instrument, not the amp. */
const isInstrument = (r: SettingRow) => /^(bass|instrument|guitar)$/i.test(r.section.trim()) || /tone knob|pickup/i.test(r.parameter);
const isInterface = (r: SettingRow) => /interface|input|focusrite|scarlett/i.test(`${r.section} ${r.parameter}`);

/** Sort quickDial rows into: on the instrument, on the Scarlett, and everything else. Same for every part. */
export function splitRows(tone: ToneResult) {
  const rows = tone.quickDial ?? [];
  return {
    instrumentRows: rows.filter(isInstrument),
    interfaceRows: rows.filter((r) => !isInstrument(r) && isInterface(r)),
    rest: rows.filter((r) => !isInstrument(r) && !isInterface(r)),
  };
}

/**
 * Split a result into what goes on the Scarlett, what goes on the Bass Amp Designer, and anything
 * else. Results made before the `garageband` field existed get a best-effort mapping from quickDial.
 */
export function splitTone(tone: ToneResult): { gb: GarageBandAmp; other: SettingRow[] } {
  const { rest } = splitRows(tone);
  if (tone.garageband) return { gb: tone.garageband, other: rest };

  const gb: GarageBandAmp = { derived: true, why: {} };
  const why = gb.why!;
  const other: SettingRow[] = [];
  const note = (c: GBControl, r: SettingRow) => {
    why[c] = [r.value, r.detail, r.why].filter(Boolean).join(" · ");
  };

  for (const r of rest) {
    const p = r.parameter.trim();
    const all = `${r.section} ${r.parameter}`;
    const text = `${r.value ?? ""} ${r.detail ?? ""}`;
    if (/model|cab/i.test(p)) {
      gb.amp = /flip|b-?15|portaflex/i.test(text) ? "Flip Top Amp" : /modern|svt-?[4-9]|gk|gallien|swr|aguilar|markbass|3.?way/i.test(text) ? "Modern Amp" : "Classic Amp";
      gb.cabinet = /1\s*x\s*15|15"/i.test(text) ? (gb.amp === "Flip Top Amp" ? 'Flip Top 1x15"' : 'Modern 1x15"') : gb.amp === "Modern Amp" ? "Modern 3 Way" : 'Classic 8x10"';
      if (/condenser|\b87\b/i.test(text)) gb.mic = "Condenser 87";
      else if (/421/.test(text)) gb.mic = "Dynamic 421";
      else if (/dynamic/i.test(text)) gb.mic = "Dynamic 20";
      note("amp", r);
    } else if (r.knob && /drive|gain/i.test(p) && !/comp/i.test(all)) {
      gb.gain = toTen(r.knob); note("gain", r);
    } else if (r.knob && /^bass$/i.test(p)) {
      gb.eq = { on: true, ...gb.eq, bass: toTen(r.knob) }; note("bass", r);
    } else if (r.knob && /^mids?$/i.test(p)) {
      gb.eq = { on: true, ...gb.eq, mid: toTen(r.knob) }; note("mid", r);
    } else if (r.knob && /^treble$/i.test(p)) {
      gb.eq = { on: true, ...gb.eq, treble: toTen(r.knob) }; note("treble", r);
    } else if (/compress/i.test(all)) {
      gb.compressor = { on: true, ...(r.knob ? { comp: toTen(r.knob) } : {}) }; note("compressor", r);
    } else if (r.knob && /master|volume/i.test(p)) {
      gb.master = toTen(r.knob); note("master", r);
    } else if (/blend/i.test(p) && r.value) {
      const di = r.value.match(/(\d+)\s*%\s*DI|DI\s*(\d+)\s*%/i);
      const amp = r.value.match(/(\d+)\s*%\s*amp|amp\s*(\d+)\s*%/i);
      if (di) gb.directBox = +(di[1] ?? di[2]);
      else if (amp) gb.directBox = 100 - +(amp[1] ?? amp[2]);
      note("blend", r);
      // Anything else in the row (e.g. panning) still needs showing.
      const pan = r.value.match(/pan[^;,.]*/i)?.[0];
      if (pan) other.push({ section: "Mix", parameter: "Pan", value: pan.replace(/^pan\s*/i, ""), detail: r.detail, why: r.why });
    } else other.push(r);
  }
  return { gb, other };
}

/** Bass Amp Designer settings as plain rows, in panel order, skipping controls the result left out. */
/** True when the tone sets any Direct Box control. Otherwise the Direct Box page has nothing to change. */
export const diIsSet = (gb: GarageBandAmp): boolean => {
  const di = gb.di;
  return !!di && (!!di.boost || di.hfCut !== undefined || di.toneOn !== undefined || !!di.tone);
};

export function gbRows(gb: GarageBandAmp): Row[] {
  const w = gb.why ?? {};
  const d = gb.documented ?? {};
  const onOff = (v?: boolean) => (v === undefined ? undefined : v ? "On" : "Off");
  const amp = "Amp", eq = "Preamp & EQ", geq = "Graphic EQ", comp = "Compressor", out = "Output";
  const rows: (Row | false)[] = [
    (gb.amp || gb.directBox !== undefined) && modelName(gb) !== (gb.amp && menuName(gb.amp)) && { group: amp, parameter: "Model", value: modelName(gb), source: d.amp },
    !!gb.amp && { group: amp, parameter: "Amp", value: menuName(gb.amp), why: w.amp, source: d.amp },
    !!gb.cabinet && { group: amp, parameter: "Cabinet", value: menuName(gb.cabinet), why: w.cabinet, source: d.cabinet },
    !!gb.mic && { group: amp, parameter: "Mic", value: gb.mic, why: w.mic, source: d.mic },
    gb.directBox !== undefined && { group: amp, parameter: "Amp / DI blend", value: `${100 - gb.directBox}% / ${gb.directBox}%`, why: w.blend, source: d.blend },
    !!gb.channel && { group: amp, parameter: "Channel", value: gb.channel, why: w.channel, source: d.channel },
    gb.bright !== undefined && { group: amp, parameter: "Bright", value: onOff(gb.bright), why: w.bright, source: d.bright },
    !!gb.gain && { group: eq, parameter: "Gain", knob: gb.gain, why: w.gain, source: d.gain },
    !!gb.eq && { group: eq, parameter: "EQ", value: onOff(gb.eq.on), why: w.eq, source: d.eq },
    !!gb.eq?.bass && { group: eq, parameter: "Bass", knob: gb.eq.bass, why: w.bass, source: d.bass },
    !!gb.eq?.mid && { group: eq, parameter: "Mid", knob: gb.eq.mid, why: w.mid, source: d.mid },
    !!gb.eq?.midFreq && { group: eq, parameter: "Mid freq (1–3)", value: String(gb.eq.midFreq), why: w.midFreq, source: d.midFreq },
    !!gb.eq?.treble && { group: eq, parameter: "Treble", knob: gb.eq.treble, why: w.treble, source: d.treble },
    gb.eq?.low !== undefined && { group: eq, parameter: "Low", value: onOff(gb.eq.low), why: w.low, source: d.low },
    gb.eq?.high !== undefined && { group: eq, parameter: "High", value: onOff(gb.eq.high), why: w.high, source: d.high },
    !!gb.graphicEq && {
      group: geq,
      parameter: "Graphic EQ",
      value: gb.graphicEq.on ? ["On", gb.graphicEq.position].filter(Boolean).join(", ") : "Off",
      bands: gb.graphicEq.on && gb.graphicEq.bands ? GB_EQ_BANDS.map((f, i) => ({ label: hz(f), value: fmtDb(gb.graphicEq!.bands![i]) })) : undefined,
      why: w.graphicEq,
      source: d.graphicEq,
    },
    !!gb.compressor && { group: comp, parameter: "Compressor", value: [onOff(gb.compressor.on), gb.compressor.on && gb.compressor.mode].filter(Boolean).join(", "), why: w.compressor, source: d.compressor },
    !!gb.compressor?.comp && { group: comp, parameter: "Comp", knob: gb.compressor.comp, why: w.comp, source: d.comp },
    !!gb.compressor?.gain && { group: comp, parameter: "Comp gain", knob: gb.compressor.gain, why: w.compGain, source: d.compGain },
    !!gb.master && { group: out, parameter: "Master", knob: gb.master, why: w.master, source: d.master },
    !!gb.di?.boost && { group: out, parameter: "DI boost", knob: gb.di.boost, why: w.diBoost, source: d.diBoost },
    gb.di?.hfCut !== undefined && { group: out, parameter: "DI HF cut", value: onOff(gb.di.hfCut), why: w.diHfCut, source: d.diHfCut },
    (gb.di?.toneOn !== undefined || !!gb.di?.tone) && { group: out, parameter: "DI tone", value: [onOff(gb.di?.toneOn), gb.di?.tone && `shape ${gb.di.tone}`].filter(Boolean).join(", "), why: w.diTone, source: d.diTone },
  ];
  return rows.filter((r): r is Row => !!r);
}

const hz = (f: number) => (f >= 1000 ? `${+(f / 1000).toFixed(2)}k` : `${f}`);
const fmtDb = (v?: number) => (v === undefined ? "0" : v > 0 ? `+${v}` : `${v}`);
