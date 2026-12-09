/**
 * The physical controls on each kind of bass, so the model can give a setting per control and the
 * UI can draw the control plate. Matched against the bass's free-text name.
 */
export interface BassControl {
  name: string;
  kind: "knob" | "selector";
  /** For knobs: how to read 0–10. */
  hint?: string;
  /** For selectors: what each position does, in order (position 1 first). */
  labels?: string[];
}

export interface BassLayout {
  match: RegExp;
  label: string;
  /** Tab label for the user's own bass with this layout. */
  short: string;
  controls: BassControl[];
  note?: string;
}

const ACTIVE = "active boost/cut: 5 = flat (center detent), above 5 boosts, below cuts";
const PASSIVE_TONE = "passive: 10 = full treble, lower rolls off highs";

export const BASS_LAYOUTS: BassLayout[] = [
  {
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
    match: /precision|p\s*bass/i,
    label: "Precision",
    short: "P-Bass (flats)",
    controls: [
      { name: "Volume", kind: "knob", hint: "0–10" },
      { name: "Tone", kind: "knob", hint: PASSIVE_TONE },
    ],
  },
];

export const layoutFor = (bass: string) => BASS_LAYOUTS.find((l) => l.match.test(bass));

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Pick the layout whose control names best match the returned controls; fall back to the name. */
export function layoutForControls(bass: string, controls: string[]) {
  const names = new Set(controls.map(norm));
  let best: BassLayout | undefined;
  let score = 0;
  for (const l of BASS_LAYOUTS) {
    const hits = l.controls.filter((c) => names.has(norm(c.name))).length;
    // Prefer full coverage of the returned controls, then fewer unmatched layout controls.
    const s = hits * 10 - (l.controls.length - hits);
    if (hits > 0 && s > score) { best = l; score = s; }
  }
  return best ?? layoutFor(bass);
}

/** One line per bass for the prompt, listing its controls. */
export function describeControls(bass: string) {
  const l = layoutFor(bass);
  if (!l) return "controls unknown: list the ones a bass like this normally has";
  const parts = l.controls.map((c) =>
    c.kind === "selector" ? `${c.name} (${c.labels!.length}-way: ${c.labels!.map((l, i) => `${i + 1} = ${l}`).join(", ")})` : `${c.name} (${c.hint})`,
  );
  return `controls: ${parts.join("; ")}${l.note ? `. ${l.note}` : ""}`;
}
