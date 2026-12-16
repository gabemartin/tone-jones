/**
 * The physical controls on each instrument the user owns, so the model can give a setting per
 * control and the UI can draw the control plate. Matched against the instrument's free-text name.
 * Adding an instrument = adding one layout here.
 */
import type { FamilyId } from "./parts.js";

export interface InstrumentControl {
  name: string;
  kind: "knob" | "selector";
  /** For knobs: how to read 0–10. */
  hint?: string;
  /** For selectors: what each position does, in order (position 1 first). */
  labels?: string[];
}

export interface InstrumentLayout {
  family: FamilyId;
  match: RegExp;
  label: string;
  /** Tab label for the user's own instrument with this layout. */
  short: string;
  controls: InstrumentControl[];
  note?: string;
}

const ACTIVE = "active boost/cut: 5 = flat (center detent), above 5 boosts, below cuts";
const PASSIVE_TONE = "passive: 10 = full treble, lower rolls off highs";

export const LAYOUTS: InstrumentLayout[] = [
  {
    family: "bass",
    match: /stingray|music\s*man|\bray\d/i,
    label: "StingRay HH",
    short: "Stingray",
    // The user's own bass: three knobs and a 3-way switch (per the user; knob labels assumed).
    controls: [
      { name: "Volume", kind: "knob", hint: "0–10" },
      { name: "Treble", kind: "knob", hint: ACTIVE },
      { name: "Bass", kind: "knob", hint: ACTIVE },
      { name: "Pickup selector", kind: "selector", labels: ["Bridge", "Both", "Neck"] },
    ],
    note: "No mid knob. 3-way selector: 1 = bridge humbucker, 2 = both humbuckers, 3 = neck humbucker.",
  },
  {
    // P/J must come before plain P.
    family: "bass",
    match: /(precision|p\s*bass).*(p\s*\/\s*j|single-coil|bridge)|p\s*\/\s*j/i,
    label: "P/J",
    short: "P-Bass (rounds)",
    controls: [
      { name: "P volume", kind: "knob", hint: "neck (split-coil) pickup level, 0–10" },
      { name: "J volume", kind: "knob", hint: "bridge (single-coil) pickup level, 0–10" },
      { name: "Tone", kind: "knob", hint: PASSIVE_TONE },
    ],
    note: "Assumes the common two-volume, one-tone P/J layout.",
  },
  {
    family: "bass",
    match: /jazz|j\s*bass/i,
    label: "Jazz",
    short: "Jazz Bass",
    controls: [
      { name: "Neck volume", kind: "knob", hint: "0–10" },
      { name: "Bridge volume", kind: "knob", hint: "0–10" },
      { name: "Tone", kind: "knob", hint: PASSIVE_TONE },
    ],
  },
  {
    family: "bass",
    match: /precision|p\s*bass/i,
    label: "Precision",
    short: "P-Bass (flats)",
    controls: [
      { name: "Volume", kind: "knob", hint: "0–10" },
      { name: "Tone", kind: "knob", hint: PASSIVE_TONE },
    ],
  },
  {
    family: "guitar",
    match: /tele(caster)?\b/i,
    label: "Telecaster",
    short: "Tele",
    controls: [
      { name: "Volume", kind: "knob", hint: "0–10" },
      { name: "Tone", kind: "knob", hint: PASSIVE_TONE },
      { name: "Pickup selector", kind: "selector", labels: ["Bridge", "Both", "Neck"] },
    ],
    note: "Two single-coils. 3-way blade: 1 = bridge pickup, 2 = both, 3 = neck pickup.",
  },
  {
    family: "guitar",
    match: /cutlass/i,
    label: "Cutlass HSS",
    short: "Cutlass",
    controls: [
      { name: "Volume", kind: "knob", hint: "0–10" },
      { name: "Tone", kind: "knob", hint: PASSIVE_TONE },
      { name: "Pickup selector", kind: "selector", labels: ["Bridge", "Bridge + mid", "Mid", "Mid + neck", "Neck"] },
    ],
    note: "Bridge humbucker, middle and neck single-coils. 5-way blade: 1 = bridge humbucker, 2 = humbucker + middle, 3 = middle, 4 = middle + neck, 5 = neck.",
  },
  {
    family: "guitar",
    match: /les\s*paul|\blp\b/i,
    label: "Les Paul",
    short: "Les Paul",
    controls: [
      { name: "Neck volume", kind: "knob", hint: "0–10" },
      { name: "Bridge volume", kind: "knob", hint: "0–10" },
      { name: "Neck tone", kind: "knob", hint: PASSIVE_TONE },
      { name: "Bridge tone", kind: "knob", hint: PASSIVE_TONE },
      { name: "Pickup selector", kind: "selector", labels: ["Rhythm", "Both", "Treble"] },
    ],
    note: "Two humbuckers. 3-way toggle: 1 = Rhythm (neck), 2 = both, 3 = Treble (bridge). With both on, the two volumes blend them.",
  },
];

/** Layouts for one family; all of them when no family is given. */
export const layoutsOf = (family?: FamilyId) => (family ? LAYOUTS.filter((l) => l.family === family) : LAYOUTS);

export const layoutFor = (name: string, family?: FamilyId) => layoutsOf(family).find((l) => l.match.test(name));

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Pick the layout whose control names best match the returned controls; fall back to the name. */
export function layoutForControls(name: string, controls: string[], family?: FamilyId) {
  const names = new Set(controls.map(norm));
  let best: InstrumentLayout | undefined;
  let score = 0;
  for (const l of layoutsOf(family)) {
    const hits = l.controls.filter((c) => names.has(norm(c.name))).length;
    // Prefer full coverage of the returned controls, then fewer unmatched layout controls.
    // Layouts with the same controls (Tele and Cutlass: Volume, Tone, selector) tie; the name decides.
    const s = hits * 10 - (l.controls.length - hits) + (l.match.test(name) ? 0.5 : 0);
    if (hits > 0 && s > score) { best = l; score = s; }
  }
  return best ?? layoutFor(name, family);
}

/** One line per instrument for the prompt, listing its controls. */
export function describeControls(name: string, family: FamilyId = "bass") {
  const l = layoutFor(name, family);
  if (!l) return `controls unknown: list the ones a ${family} like this normally has`;
  const parts = l.controls.map((c) =>
    c.kind === "selector" ? `${c.name} (${c.labels!.length}-way: ${c.labels!.map((l, i) => `${i + 1} = ${l}`).join(", ")})` : `${c.name} (${c.hint})`,
  );
  return `controls: ${parts.join("; ")}${l.note ? `. ${l.note}` : ""}`;
}
