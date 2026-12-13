/**
 * GarageBand's guitar plug-ins: Amp Designer and Pedalboard. Every name below is copied from
 * GarageBand itself (the MADSP framework's menu strings and Amp Designer's CSParameterOrder.plist,
 * GarageBand 10, read Dec 2026), not guessed. Keep the lists in GarageBand's menu order.
 */
import type { Knob } from "./knob.js";

/** Amp Designer's Amp menu. */
export const AD_AMPS = [
  "Small Tweed Combo", "Large Tweed Combo", "Mini Tweed Combo", "Large Black Panel Combo", "Silver Panel Combo",
  "Mini Black Panel Combo", "Small Brown Panel Combo", "Blues Blaster Combo", "Vintage British Stack", "Modern British Stack",
  "Brown Stack", "British Blues Combo", "Modern American Stack", "Studio Combo", "British Combo", "Small British Combo",
  "Boutique British Combo", "Sunshine Stack", "Small Sunshine Combo", "Stadium Stack", "Stadium Combo", "Boutique Retro Combo",
  "High Octane Stack", "Turbo Stack", "Pawnshop Combo", "Clean Preamp",
] as const;

/** Amp Designer's Cabinet menu. */
export const AD_CABINETS = [
  "Tweed 1x12", "Tweed 4x10", "Tweed 1x10", "Black Panel 4x10", "Silver Panel 2x12", "Black Panel 1x10", "Brown Panel 1x12",
  "Brown Panel 1x15", "Vintage British 4x12", "Modern British 4x12", "Brown 4x12", "British Blues 2x12", "Modern American 4x12",
  "Studio 1x12", "British 2x12", "British 1x12", "Boutique British 2x12", "Sunshine 4x12", "Sunshine 1x12", "Stadium 4x12",
  "Stadium 2x12", "Boutique Retro 2x12", "High Octane 4x12", "Turbo 4x12", "Pawnshop 1x8",
] as const;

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
export interface Row { parameter: string; value?: string; detail?: string; knob?: Knob; why?: string; source?: number }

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
