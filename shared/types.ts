import type { Knob } from "./knob.js";
import type { Part } from "./parts.js";
import type { AmpDesignerSettings, PedalboardSettings } from "./garageband-guitar.js";
export type { Knob } from "./knob.js";
export type { Part } from "./parts.js";

export interface GearProfile {
  /** Every bass you own; a bass tone's bestBass is chosen from this list. */
  basses: string[];
  /** Every guitar you own; rhythm and lead tones pick bestGuitar from this list. */
  guitars?: string[];
  /** Interface / amp-sim chain, e.g. "Focusrite Scarlett + amp sim" */
  rig: string;
  /** Optional second amp to also get settings for */
  altAmp?: string;
}

export interface ToneRequest {
  song: string;
  artist: string;
  /** Which part to dial in. Missing on entries saved before parts existed: those are bass. */
  part?: Part;
  gear: GearProfile;
  /** HTML from the expanded-context editor. Images use local `/api/uploads/` URLs. */
  context?: string;
}

export interface SettingRow {
  section: string; // Interface, Amp sim, Dynamics, Output...
  parameter: string;
  /** Dial-ready text for non-rotary settings only (switches, models, ratios). Omit when `knob` is set. */
  value?: string;
  /** Optional one short qualifier shown under the value, e.g. "bright switch off". */
  detail?: string;
  /** One short sentence, hidden by default in the UI. */
  why: string;
  knob?: Knob;
  /** 1-based index into sources when a source states this setting; absent = inferred. */
  source?: number;
}

export interface AltAmp {
  name: string;
  /** Short caveat, e.g. "approximation; check knob labels". */
  caveat?: string;
  rows: { parameter: string; value: string; knob?: Knob; source?: number }[];
}

/** Every control on GarageBand's Bass Amp Designer, as laid out on the plug-in. */
export const GB_AMPS = ["Classic Amp", "Modern Amp", "Flip Top Amp"] as const;
export const GB_CABINETS = [
  "Classic 8x10\"",
  "Flip Top 1x15\"",
  "Modern 1x15\"",
  "Modern 1x10\"",
  "Modern 1x6\"",
  "Modern 3 Way",
  "Direct (PowerAmp Out)",
  "Direct (PreAmp Out)",
] as const;
export const GB_MICS = ["Condenser 87", "Dynamic 20", "Dynamic 421"] as const;
export const GB_EQ_BANDS = [40, 100, 250, 625, 1560, 3900, 6600] as const;

export type GBControl =
  | "amp" | "cabinet" | "mic" | "channel" | "bright" | "gain"
  | "eq" | "bass" | "mid" | "treble" | "low" | "midFreq" | "high"
  | "graphicEq" | "compressor" | "comp" | "compGain" | "compMode"
  | "master" | "blend" | "diBoost" | "diHfCut" | "diTone";

export interface GarageBandAmp {
  amp?: (typeof GB_AMPS)[number];
  cabinet?: (typeof GB_CABINETS)[number];
  mic?: (typeof GB_MICS)[number];
  /** I = active basses (0 dB), II = passive (-15 dB pad). */
  channel?: "I" | "II";
  bright?: boolean;
  gain?: Knob;
  eq?: { on: boolean; bass?: Knob; mid?: Knob; treble?: Knob; low?: boolean; midFreq?: 1 | 2 | 3; high?: boolean };
  /** bands: dB boost/cut for 40, 100, 250, 625, 1560, 3900, 6600 Hz. */
  graphicEq?: { on: boolean; position?: "pre" | "post"; bands?: number[] };
  compressor?: { on: boolean; comp?: Knob; gain?: Knob; mode?: "soft" | "hard" };
  master?: Knob;
  /** Amp ↔ Direct Box blend: 0 = all amp, 100 = all direct box. */
  directBox?: number;
  /** The Direct Box page: Boost knob, HF Cut button, Tone on/off and its 1–6 shape knob. */
  di?: { boost?: Knob; hfCut?: boolean; toneOn?: boolean; tone?: 1 | 2 | 3 | 4 | 5 | 6 };
  /** One short sentence per control you set. */
  why?: Partial<Record<GBControl, string>>;
  /** Controls a cited source states: control -> 1-based index into sources. Absent = inferred. */
  documented?: Partial<Record<GBControl, number>>;
  /** Set client-side when mapped from an older generic result. */
  derived?: boolean;
}

/** One control on an instrument, named exactly as on its control plate. */
export interface ControlSetting {
  control: string;
  knob?: Knob;
  /** Selector position, 1-based. */
  position?: number;
  /** Short text for anything that is not a knob or selector position. */
  value?: string;
  why?: string;
  /** 1-based index into sources when a source states this setting; absent = inferred. */
  source?: number;
}

/** An owned bass, control by control. Read it through instrumentView() rather than directly. */
export interface BassSettings {
  /** The bass's name as given in the gear list. */
  bass: string;
  /** One short sentence on how well this bass fits the song. */
  fit?: string;
  controls: ControlSetting[];
}

/** An owned guitar, control by control. Same shape as BassSettings under the guitar's field name. */
export interface GuitarSettings {
  guitar: string;
  fit?: string;
  controls: ControlSetting[];
}

/** One piece of the original recording rig. */
export interface RealGear {
  /** A GEAR id from shared/captures.ts, or plain text for gear with no curated captures yet. */
  gear: string;
  /** One short sentence on how it was used on the song. */
  why?: string;
  /** 1-based index into sources when a source names this gear for the song. */
  source?: number;
}

export interface Source {
  title: string;
  url: string;
}

/** A remote picture offered by the image picker, before it is downloaded. */
export interface ImageCandidate {
  url: string;
  thumb: string;
  source: string;
  label: string;
}

export interface ToneResult {
  /** Set client-side from the entry's request (see withPart); missing = bass. */
  part?: Part;
  song: string;
  artist: string;
  summary: string;
  /** Short disclaimer when settings are inferred rather than documented. */
  caveat?: string;
  /** Field names depend on the part's family (FAMILIES[..].keys); read them through instrumentView(). */
  setup: {
    pickupsAndTone: string;
    bestBass?: string;
    dampingAndTechnique?: string;
    /** 1-based index into sources when a source names this bass for the song/era. */
    bestBassSource?: number;
    bestGuitar?: string;
    pickingAndTechnique?: string;
    bestGuitarSource?: number;
  };
  /** Knob-by-knob settings for every owned bass, best match first. Older results lack this. */
  bassSettings?: BassSettings[] | BassSettings;
  /** Knob-by-knob settings for every owned guitar, best match first. */
  guitarSettings?: GuitarSettings[];
  quickDial: SettingRow[];
  /** GarageBand Bass Amp Designer settings (bass). Older results lack this. */
  garageband?: GarageBandAmp;
  /** GarageBand Amp Designer settings (guitar). */
  ampDesigner?: AmpDesignerSettings;
  /** GarageBand Pedalboard stompboxes in signal order (guitar). */
  pedalboard?: PedalboardSettings;
  altAmp?: AltAmp;
  /** The gear the part was recorded with, in signal order. Feeds the NAM view (shared/captures.ts). */
  realRig?: RealGear[];
  sources: Source[];
  /** Tuning on the recording, e.g. "Standard (EADG)", "Half-step down (Eb Ab Db Gb)". Detail page only. */
  tuning?: string;
  /** 1-based index into sources when a source states the tuning; absent = unverified guess. */
  tuningSource?: number;
}

/** A featured image downloaded and stored under `/api/uploads/`. */
export interface SongImage {
  /** Local URL, e.g. `/api/uploads/<hash>.webp`. */
  src: string;
  /** Where the picture came from, e.g. "iTunes". */
  source: string;
  /** Original remote URL that was downloaded. */
  sourceUrl: string;
  /** Pixel size of the stored file, copied onto the img so layout is reserved before it loads. */
  width?: number;
  height?: number;
}

export interface CacheEntry {
  key: string;
  createdAt: string;
  request: ToneRequest;
  result: ToneResult;
  image?: SongImage;
  /**
   * Every source any lookup of this song has found, cited or not. Each save keeps the old list and
   * adds what's new, and Refresh hands it to the model so it builds on it instead of starting over.
   */
  library?: Source[];
}
