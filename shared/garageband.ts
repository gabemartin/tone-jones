import { knobRange, type Knob } from "./knob.js";
import type { GarageBandAmp, GBControl, SettingRow, ToneResult } from "./types.js";

/** GarageBand knobs read 0–10; convert any knob (clock or ten) to that scale. */
export function toTen(k: Knob): Knob {
  if (k.unit === "ten") return k;
  const { t0, t1 } = knobRange(k);
  const r = (t: number) => Math.round(t * 20) / 2; // nearest 0.5
  return { unit: "ten", from: r(t0), to: r(t1) };
}

/** Settings on the instrument itself (tone knob, pickups) belong with the bass, not the amp. */
const isBass = (r: SettingRow) => /^(bass|instrument|guitar)$/i.test(r.section.trim()) || /tone knob|pickup/i.test(r.parameter);
const isInterface = (r: SettingRow) => /interface|input|focusrite|scarlett/i.test(`${r.section} ${r.parameter}`);

/**
 * Split a result into what goes on the Scarlett, what goes on the Bass Amp Designer, and anything
 * else. Results made before the `garageband` field existed get a best-effort mapping from quickDial.
 */
export function splitTone(tone: ToneResult): { gb: GarageBandAmp; bassRows: SettingRow[]; interfaceRows: SettingRow[]; other: SettingRow[] } {
  const bassRows = tone.quickDial.filter(isBass);
  const interfaceRows = tone.quickDial.filter((r) => !isBass(r) && isInterface(r));
  const rest = tone.quickDial.filter((r) => !isBass(r) && !isInterface(r));
  if (tone.garageband) return { gb: tone.garageband, bassRows, interfaceRows, other: rest };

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
  return { gb, bassRows, interfaceRows, other };
}
