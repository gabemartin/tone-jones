import { knobRange, type Knob } from "./knob.js";
import type { GarageBandAmp, GBControl, SettingRow, ToneResult } from "./types.js";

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
