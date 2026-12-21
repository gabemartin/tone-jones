/**
 * GarageBand's guitar plug-ins: Amp Designer and Pedalboard. Every name below is copied from
 * GarageBand itself (the MADSP framework's menu strings and Amp Designer's CSParameterOrder.plist,
 * GarageBand 10, read Dec 2026), not guessed. Keep the lists in GarageBand's menu order.
 */
import type { Knob } from "./knob.js";
import { toTen } from "./garageband.js";

/** Amp Designer's Amp menu. */
export const AD_AMPS = [
  "Small Tweed Combo", "Large Tweed Combo", "Mini Tweed Combo", "Large Black Panel Combo", "Silver Panel Combo",
  "Mini Black Panel Combo", "Small Brown Panel Combo", "Blues Blaster Combo", "Vintage British Stack", "Modern British Stack",
  "Brown Stack", "British Blues Combo", "Modern American Stack", "Studio Combo", "British Combo", "Small British Combo",
  "Boutique British Combo", "Sunshine Stack", "Small Sunshine Combo", "Stadium Stack", "Stadium Combo", "Boutique Retro Combo",
  "High Octane Stack", "Turbo Stack", "Pawnshop Combo", "Clean Preamp",
] as const;

export type AdAmp = (typeof AD_AMPS)[number];

/** Amp Designer's Cabinet menu. */
export const AD_CABINETS = [
  "Tweed 1x12", "Tweed 4x10", "Tweed 1x10", "Black Panel 4x10", "Silver Panel 2x12", "Black Panel 1x10", "Brown Panel 1x12",
  "Brown Panel 1x15", "Vintage British 4x12", "Modern British 4x12", "Brown 4x12", "British Blues 2x12", "Modern American 4x12",
  "Studio 1x12", "British 2x12", "British 1x12", "Boutique British 2x12", "Sunshine 4x12", "Sunshine 1x12", "Stadium 4x12",
  "Stadium 2x12", "Boutique Retro 2x12", "High Octane 4x12", "Turbo 4x12", "Pawnshop 1x8",
] as const;
export type AdCabinet = (typeof AD_CABINETS)[number];

/** EQ type switch: the tone stack's voicing. */
export const AD_EQ_TYPES = ["British Bright", "US Classic", "Boutique"] as const;
export const AD_MICS = ["Condenser 414", "Dynamic 57", "Dynamic 609", "Ribbon 121"] as const;
export const AD_REVERBS = [
  "Vintage Spring", "Simple Spring", "Mellow Spring", "Bright Spring", "Dark Spring", "Resonant Spring", "Boutique Spring",
  "Sweet Reverb", "Rich Reverb", "Warm Reverb",
] as const;
export const AD_FX_MODES = ["Tremolo", "Vibrato"] as const;

/** Rotary controls on the Amp Designer faceplate, in faceplate order. */
export const AD_KNOBS = ["gain", "bass", "mids", "treble", "presence", "master", "output"] as const;
type AdKnob = (typeof AD_KNOBS)[number];

/** Every control a result can set, for the why/documented maps. */
export const AD_CONTROLS = ["amp", "cabinet", "eqType", "mic", "micPosition", ...AD_KNOBS, "reverb", "fx"] as const;
export type AdControl = (typeof AD_CONTROLS)[number];

export interface AmpDesignerSettings extends Partial<Record<AdKnob, Knob>> {
  amp?: (typeof AD_AMPS)[number];
  cabinet?: (typeof AD_CABINETS)[number];
  eqType?: (typeof AD_EQ_TYPES)[number];
  mic?: (typeof AD_MICS)[number];
  /** Where the mic sits on the speaker, e.g. "centered, close" or "off-axis, back a little". */
  micPosition?: string;
  reverb?: { on: boolean; type?: (typeof AD_REVERBS)[number]; level?: Knob };
  fx?: { on: boolean; mode?: (typeof AD_FX_MODES)[number]; depth?: Knob; speed?: Knob };
  why?: Partial<Record<AdControl, string>>;
  documented?: Partial<Record<AdControl, number>>;
}

/** Pedalboard stompboxes, grouped as the Pedalboard's browser filters them. */
export const PEDALS = {
  Distortion: ["Vintage Drive", "Hi-Drive", "Double Dragon", "Tube Burner", "Grit", "Grinder", "Rawk! Distortion", "Fuzz Machine", "Happy Face Fuzz", "Monster Fuzz", "Candy Fuzz", "Octafuzz"],
  Modulation: ["Heavenly Chorus", "Retro Chorus", "Robo Flanger", "Flange Factory", "Phase Tripper", "Phaze 2", "Roto Phase", "Spin Box", "The Vibe", "Trem-o-tone", "Roswell Ringer"],
  Delay: ["Blue Echo", "Tru-Tape Delay", "Tie Dye Delay", "Spring Box"],
  Filter: ["Classic Wah", "Modern Wah", "Auto Funk", "Graphic EQ"],
  Pitch: ["Dr. Octave", "Wham"],
  Dynamics: ["Squash Compressor"],
} as const;
export const PEDAL_NAMES = Object.values(PEDALS).flat();
export type PedalName = (typeof PEDAL_NAMES)[number];

export interface PedalSetting {
  pedal: PedalName;
  /** Knobs and switches as printed on the pedal. */
  controls: { control: string; knob?: Knob; value?: string; source?: number }[];
  why?: string;
  /** 1-based index into sources when a source names this effect for the song. */
  source?: number;
}

/** Stompboxes in signal order, guitar first. Empty = no pedals. */
export type PedalboardSettings = PedalSetting[];

const LABELS: Record<AdControl, string> = {
  amp: "Amp", cabinet: "Cabinet", eqType: "EQ type", mic: "Mic", micPosition: "Mic position",
  gain: "Gain", bass: "Bass", mids: "Mids", treble: "Treble", presence: "Presence", master: "Master", output: "Output",
  reverb: "Reverb", fx: "Tremolo / Vibrato",
};

/** A display row: the same shape the tone sheet's knob lists take. */
/** One labelled value, e.g. a graphic EQ band. */
export interface Band { label: string; value: string }

export interface Row {
  parameter: string;
  value?: string;
  detail?: string;
  /** Per-band values (graphic EQ). Lists show them as a grid; other views join them into the detail line. */
  bands?: Band[];
  knob?: Knob;
  why?: string;
  source?: number;
  /** Link the value opens, e.g. a capture's download page. */
  href?: string;
  /** Section heading for grouped list views (e.g. "Amp", "EQ"). Rows without one share an untitled section. */
  group?: string;
}

/** Amp Designer settings as rows in faceplate order, skipping controls the result left out. */
export function ampDesignerRows(ad: AmpDesignerSettings): Row[] {
  const row = (c: AdControl, r: Omit<Row, "parameter">): Row => ({ parameter: LABELS[c], why: ad.why?.[c], source: ad.documented?.[c], ...r });
  const rows: Row[] = [];
  for (const c of ["amp", "cabinet", "eqType", "mic", "micPosition"] as const) if (ad[c]) rows.push(row(c, { value: ad[c] }));
  for (const c of AD_KNOBS) if (ad[c]) rows.push(row(c, { knob: ad[c] }));
  if (ad.reverb) rows.push(row("reverb", ad.reverb.on ? { value: ad.reverb.type ?? "On", knob: ad.reverb.level } : { value: "Off" }));
  if (ad.fx) rows.push(row("fx", ad.fx.on ? { value: ad.fx.mode ?? "On", knob: ad.fx.depth, detail: ad.fx.speed ? `speed ${ad.fx.speed.from === ad.fx.speed.to ? ad.fx.speed.from : `${ad.fx.speed.from}–${ad.fx.speed.to}`}` : undefined } : { value: "Off" }));
  return rows;
}

/** One pedal's controls as rows. */
export const pedalRows = (p: PedalSetting): Row[] => p.controls.map((c) => ({ parameter: c.control, knob: c.knob, value: c.value, source: c.source }));

/** A GarageBand Library guitar patch and what it loads into Amp Designer. */
export interface AdPatch {
  name: string;
  category: string;
  amp: AdAmp;
  cabinet?: AdCabinet;
  gain: number;
  treble: number;
}

/**
 * GarageBand's Library guitar patches (Electric Guitar and Bass, 01-04) and their Amp Designer amp,
 * cabinet, Gain and Treble, read from each patch's #Root.cst (GarageBand 10, Dec 2026). Patches with
 * no Amp Designer (Heavenly Tweed) are left out.
 */
export const AD_PATCHES: AdPatch[] = [
  { name: "Amazing Tweed", category: "01 Clean Guitar", amp: "Mini Tweed Combo", cabinet: "Tweed 1x10", gain: 3.0, treble: 4.7 },
  { name: "Brit and Clean", category: "01 Clean Guitar", amp: "British Combo", cabinet: "British 2x12", gain: 5.6, treble: 6.6 },
  { name: "Chicken Pickin'", category: "01 Clean Guitar", amp: "Silver Panel Combo", cabinet: "Silver Panel 2x12", gain: 5.8, treble: 8.1 },
  { name: "Clean Echoes", category: "01 Clean Guitar", amp: "Large Tweed Combo", cabinet: "Tweed 4x10", gain: 4.8, treble: 5.7 },
  { name: "Clean Studio Stack", category: "01 Clean Guitar", amp: "Vintage British Stack", cabinet: "Vintage British 4x12", gain: 2.6, treble: 6.7 },
  { name: "Cool Jazz Combo", category: "01 Clean Guitar", amp: "Silver Panel Combo", cabinet: "Silver Panel 2x12", gain: 3.2, treble: 3.5 },
  { name: "Country Gent", category: "01 Clean Guitar", amp: "Mini Tweed Combo", cabinet: "Tweed 4x10", gain: 4.8, treble: 5.1 },
  { name: "Dublin Delay", category: "01 Clean Guitar", amp: "British Combo", cabinet: "British 2x12", gain: 5.9, treble: 6.3 },
  { name: "Dyna-Trem", category: "01 Clean Guitar", amp: "Clean Preamp", cabinet: "Stadium 2x12", gain: 6.5, treble: 5.9 },
  { name: "Echo Studio", category: "01 Clean Guitar", amp: "Mini Tweed Combo", cabinet: "Black Panel 4x10", gain: 3.9, treble: 5.9 },
  { name: "Move the Mics", category: "01 Clean Guitar", amp: "Vintage British Stack", cabinet: "Vintage British 4x12", gain: 4.6, treble: 6.4 },
  { name: "Multi-Phase Amp", category: "01 Clean Guitar", amp: "Small Brown Panel Combo", cabinet: "Brown Panel 1x12", gain: 2.8, treble: 8.2 },
  { name: "Mystery Chorus", category: "01 Clean Guitar", amp: "Mini Tweed Combo", cabinet: "Tweed 1x10", gain: 6.9, treble: 4.8 },
  { name: "Old Time Tremolo", category: "01 Clean Guitar", amp: "Large Black Panel Combo", cabinet: "Black Panel 4x10", gain: 5.1, treble: 6.9 },
  { name: "Spin Speaker Blues", category: "01 Clean Guitar", amp: "Silver Panel Combo", cabinet: "Silver Panel 2x12", gain: 4.4, treble: 6.8 },
  { name: "Surfin' in Stereo", category: "01 Clean Guitar", amp: "Silver Panel Combo", cabinet: "Silver Panel 2x12", gain: 5.7, treble: 8.4 },
  { name: "Vibrato Verb", category: "01 Clean Guitar", amp: "Blues Blaster Combo", cabinet: "Brown Panel 1x15", gain: 4.8, treble: 6.5 },
  { name: "Warm British Combo", category: "01 Clean Guitar", amp: "Small British Combo", cabinet: "British 1x12", gain: 4.0, treble: 5.4 },
  { name: "Worlds Smallest Amp", category: "01 Clean Guitar", amp: "Small British Combo", cabinet: "Tweed 1x12", gain: 5.8, treble: 6.7 },
  { name: "Amp Switcher", category: "02 Crunch Guitar", amp: "Small Tweed Combo", cabinet: "Tweed 1x12", gain: 3.9, treble: 6.6 },
  { name: "Big Brute Blues", category: "02 Crunch Guitar", amp: "Large Tweed Combo", cabinet: "Tweed 4x10", gain: 5.3, treble: 6.3 },
  { name: "British Invasion", category: "02 Crunch Guitar", amp: "British Combo", cabinet: "British 2x12", gain: 6.9, treble: 7.3 },
  { name: "Broken Up Brit", category: "02 Crunch Guitar", amp: "British Combo", cabinet: "British 2x12", gain: 10.0, treble: 4.8 },
  { name: "Cheap Studio Time", category: "02 Crunch Guitar", amp: "Stadium Stack", cabinet: "Stadium 4x12", gain: 4.3, treble: 4.3 },
  { name: "Chord Burner", category: "02 Crunch Guitar", amp: "Stadium Stack", cabinet: "Stadium 4x12", gain: 5.1, treble: 6.2 },
  { name: "Double Brit Phaser", category: "02 Crunch Guitar", amp: "Vintage British Stack", cabinet: "British 1x12", gain: 6.9, treble: 4.8 },
  { name: "Double Driven", category: "02 Crunch Guitar", amp: "British Combo", cabinet: "British 2x12", gain: 9.1, treble: 5.3 },
  { name: "Eighties Goth", category: "02 Crunch Guitar", amp: "British Combo", cabinet: "Vintage British 4x12", gain: 5.9, treble: 4.6 },
  { name: "Fat Amp", category: "02 Crunch Guitar", amp: "Large Black Panel Combo", cabinet: "Black Panel 4x10", gain: 6.2, treble: 7.7 },
  { name: "Heartbroken", category: "02 Crunch Guitar", amp: "Vintage British Stack", cabinet: "Boutique Retro 2x12", gain: 6.3, treble: 7.4 },
  { name: "Honk n' Drive", category: "02 Crunch Guitar", amp: "Mini Tweed Combo", cabinet: "Tweed 4x10", gain: 10.0, treble: 4.8 },
  { name: "Indie Scorcher", category: "02 Crunch Guitar", amp: "Stadium Combo", cabinet: "Stadium 2x12", gain: 6.7, treble: 4.9 },
  { name: "Old School Punk", category: "02 Crunch Guitar", amp: "Vintage British Stack", cabinet: "Vintage British 4x12", gain: 5.8, treble: 6.2 },
  { name: "Panning Swirl", category: "02 Crunch Guitar", amp: "Vintage British Stack", cabinet: "Vintage British 4x12", gain: 3.3, treble: 5.1 },
  { name: "Practice Space", category: "02 Crunch Guitar", amp: "Sunshine Stack", cabinet: "Tweed 4x10", gain: 5.9, treble: 4.8 },
  { name: "Razor Amp", category: "02 Crunch Guitar", amp: "Large Black Panel Combo", cabinet: "Pawnshop 1x8", gain: 8.3, treble: 6.6 },
  { name: "Royal Rock", category: "02 Crunch Guitar", amp: "British Combo", cabinet: "British 2x12", gain: 9.1, treble: 5.5 },
  { name: "Starlit Cavern", category: "02 Crunch Guitar", amp: "Stadium Stack", cabinet: "Stadium 4x12", gain: 7.7, treble: 6.8 },
  { name: "Swampland", category: "02 Crunch Guitar", amp: "Mini Tweed Combo", cabinet: "Pawnshop 1x8", gain: 6.1, treble: 5.9 },
  { name: "Woolly Octave", category: "02 Crunch Guitar", amp: "Stadium Stack", cabinet: "Pawnshop 1x8", gain: 8.6, treble: 5.2 },
  { name: "American Stack Crunch", category: "03 Distorted Guitar", amp: "Modern American Stack", cabinet: "Modern American 4x12", gain: 4.8, treble: 7.0 },
  { name: "Bell-Bottomed Stack", category: "03 Distorted Guitar", amp: "Vintage British Stack", cabinet: "Vintage British 4x12", gain: 5.7, treble: 6.7 },
  { name: "Big Hair Harmonics", category: "03 Distorted Guitar", amp: "High Octane Stack", cabinet: "Pawnshop 1x8", gain: 8.8, treble: 4.3 },
  { name: "Black DI", category: "03 Distorted Guitar", amp: "Clean Preamp", gain: 6.1, treble: 5.0 },
  { name: "Brown Tone Metal", category: "03 Distorted Guitar", amp: "Brown Stack", cabinet: "Brown 4x12", gain: 7.7, treble: 5.8 },
  { name: "Burnin' Tweed", category: "03 Distorted Guitar", amp: "Mini Tweed Combo", cabinet: "Tweed 1x10", gain: 10.0, treble: 8.3 },
  { name: "Classic Drive", category: "03 Distorted Guitar", amp: "Vintage British Stack", cabinet: "Vintage British 4x12", gain: 5.4, treble: 4.8 },
  { name: "Flangilated Lead", category: "03 Distorted Guitar", amp: "Boutique British Combo", cabinet: "British 1x12", gain: 8.3, treble: 7.1 },
  { name: "Maelstrom", category: "03 Distorted Guitar", amp: "Modern American Stack", cabinet: "Modern American 4x12", gain: 10.0, treble: 7.2 },
  { name: "Midrange Solo", category: "03 Distorted Guitar", amp: "Vintage British Stack", cabinet: "Boutique Retro 2x12", gain: 7.6, treble: 2.1 },
  { name: "Modern British Metal", category: "03 Distorted Guitar", amp: "Modern British Stack", cabinet: "Modern British 4x12", gain: 10.0, treble: 7.0 },
  { name: "Off Axis", category: "03 Distorted Guitar", amp: "High Octane Stack", cabinet: "High Octane 4x12", gain: 8.5, treble: 5.2 },
  { name: "Souped Up Amp", category: "03 Distorted Guitar", amp: "Large Black Panel Combo", cabinet: "Black Panel 4x10", gain: 8.6, treble: 4.7 },
  { name: "Stadium Spread", category: "03 Distorted Guitar", amp: "British Combo", cabinet: "British 2x12", gain: 10.0, treble: 7.1 },
  { name: "Super Fuzz", category: "03 Distorted Guitar", amp: "Vintage British Stack", cabinet: "Vintage British 4x12", gain: 6.5, treble: 4.1 },
  { name: "Time to Shred", category: "03 Distorted Guitar", amp: "High Octane Stack", cabinet: "Modern British 4x12", gain: 9.8, treble: 5.1 },
  { name: "Wide Wide Wah", category: "03 Distorted Guitar", amp: "Pawnshop Combo", cabinet: "Pawnshop 1x8", gain: 4.8, treble: 5.0 },
  { name: "Blue Wave", category: "04 Experimental Guitar", amp: "Boutique Retro Combo", cabinet: "Boutique Retro 2x12", gain: 4.7, treble: 4.0 },
  { name: "Cascade", category: "04 Experimental Guitar", amp: "Studio Combo", cabinet: "Studio 1x12", gain: 3.8, treble: 6.5 },
  { name: "Condensator", category: "04 Experimental Guitar", amp: "Silver Panel Combo", cabinet: "Silver Panel 2x12", gain: 5.1, treble: 5.0 },
  { name: "Crusher", category: "04 Experimental Guitar", amp: "Turbo Stack", cabinet: "Turbo 4x12", gain: 6.9, treble: 4.8 },
  { name: "Mosquitar", category: "04 Experimental Guitar", amp: "Large Black Panel Combo", cabinet: "Silver Panel 2x12", gain: 5.0, treble: 6.4 },
  { name: "Reversal of Fortune", category: "04 Experimental Guitar", amp: "Boutique British Combo", cabinet: "Boutique British 2x12", gain: 4.4, treble: 7.0 },
  { name: "Sitar", category: "04 Experimental Guitar", amp: "Boutique Retro Combo", cabinet: "Boutique Retro 2x12", gain: 4.7, treble: 4.0 },
  { name: "Spring Theory", category: "04 Experimental Guitar", amp: "Mini Black Panel Combo", cabinet: "British 1x12", gain: 5.5, treble: 6.3 },
];

const tenMid = (k?: Knob) => (k ? (({ from, to }) => (from + to) / 2)(toTen(k)) : undefined);

/** The Library patch closest to these Amp Designer settings, and the menus still to change after loading it. */
export function adStartingPatch(ad: AmpDesignerSettings): { patch: AdPatch; change: { menu: "Amp" | "Cabinet"; to: string }[] } | undefined {
  if (!ad.amp) return;
  const gain = tenMid(ad.gain);
  const treble = tenMid(ad.treble);
  const cost = (p: AdPatch) =>
    (p.amp === ad.amp ? 0 : 20) + (ad.cabinet && p.cabinet !== ad.cabinet ? 5 : 0) + (gain === undefined ? 0 : Math.abs(p.gain - gain)) + (treble === undefined ? 0 : Math.abs(p.treble - treble));
  const patch = [...AD_PATCHES].sort((a, b) => cost(a) - cost(b))[0];
  const change: { menu: "Amp" | "Cabinet"; to: string }[] = [];
  if (ad.amp !== patch.amp) change.push({ menu: "Amp", to: ad.amp });
  if (ad.cabinet && ad.cabinet !== patch.cabinet) change.push({ menu: "Cabinet", to: ad.cabinet });
  return { patch, change };
}
