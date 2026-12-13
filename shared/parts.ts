/**
 * Every part a saved tone can be for, and the instrument family behind it. This registry is the one
 * place to add a part (e.g. "acoustic") or a family: the form, list filters, cache key, schema,
 * prompt, validation and tone sheet all read from it.
 */
import type { CacheEntry, ControlSetting, GearProfile, ToneResult } from "./types.js";

export type PluginId = "bassAmpDesigner" | "ampDesigner" | "pedalboard";

export interface Family {
  /** Singular and plural nouns used in prompts and labels. */
  noun: string;
  plural: string;
  /** GearProfile list holding the user's instruments of this family. */
  gearKey: "basses" | "guitars";
  /** Field names in a stored ToneResult. Bass keeps its original names so saved entries stay valid. */
  keys: {
    settings: "bassSettings" | "guitarSettings";
    /** Name field inside one settings entry. */
    item: "bass" | "guitar";
    best: "bestBass" | "bestGuitar";
    bestSource: "bestBassSource" | "bestGuitarSource";
    technique: "dampingAndTechnique" | "pickingAndTechnique";
  };
  /** Label for the technique fact on the tone sheet. */
  techniqueLabel: string;
  /** What the technique field should cover, for the prompt. */
  techniqueHint: string;
  tuning: { standard: string; examples: string };
  /** GarageBand plug-ins this family is dialed in on, in signal order. */
  plugins: PluginId[];
  /** Whether the user's alternate amp (gear.altAmp) applies. */
  altAmp: boolean;
}

export const FAMILIES = {
  bass: {
    noun: "bass",
    plural: "basses",
    gearKey: "basses",
    keys: { settings: "bassSettings", item: "bass", best: "bestBass", bestSource: "bestBassSource", technique: "dampingAndTechnique" },
    techniqueLabel: "Damping and technique",
    techniqueHint: "muting, damping, fingers or pick",
    tuning: { standard: "Standard (E A D G)", examples: "'Standard (E A D G)', 'Half-step down (Eb Ab Db Gb)', 'Drop D (D A D G)'" },
    plugins: ["bassAmpDesigner"],
    altAmp: true,
  },
  guitar: {
    noun: "guitar",
    plural: "guitars",
    gearKey: "guitars",
    keys: { settings: "guitarSettings", item: "guitar", best: "bestGuitar", bestSource: "bestGuitarSource", technique: "pickingAndTechnique" },
    techniqueLabel: "Picking and technique",
    techniqueHint: "pick or fingers, strumming or palm muting, vibrato and bends",
    tuning: { standard: "Standard (E A D G B E)", examples: "'Standard (E A D G B E)', 'Half-step down (Eb Ab Db Gb Bb Eb)', 'Drop D (D A D G B E)', 'Open G (D G D G B D)'" },
    plugins: ["ampDesigner", "pedalboard"],
    altAmp: false,
  },
} as const satisfies Record<string, Family>;

export type FamilyId = keyof typeof FAMILIES;

export interface PartDef {
  label: string;
  family: FamilyId;
  /** "the bass tone", "the lead guitar tone": what the search is for. */
  toneNoun: string;
  /** Extra prompt line saying which part of the song to dial in. Empty when the family says it all. */
  focus: string;
}

export const PARTS = {
  bass: { label: "Bass", family: "bass", toneNoun: "bass", focus: "" },
  rhythm: {
    label: "Rhythm",
    family: "guitar",
    toneNoun: "rhythm guitar",
    focus: "Dial in the rhythm guitar part: the main riff or chord part that carries the song. If several guitars play rhythm, pick the most prominent one.",
  },
  lead: {
    label: "Lead",
    family: "guitar",
    toneNoun: "lead guitar",
    focus: "Dial in the lead guitar part: the solo, fills and melodic lines. If there is no separate lead, use the most prominent lead line.",
  },
} as const satisfies Record<string, PartDef>;

export type Part = keyof typeof PARTS;
export const PART_IDS = Object.keys(PARTS) as Part[];
export const DEFAULT_PART: Part = "bass";

export const isPart = (v: unknown): v is Part => typeof v === "string" && v in PARTS;
/** Entries saved before parts existed have none: they are bass. */
export const partOf = (x?: { part?: Part } | null): Part => (x?.part && isPart(x.part) ? x.part : DEFAULT_PART);
export const familyOf = (part: Part): Family => FAMILIES[PARTS[part].family];

/** The user's instruments for a part, blanks removed. */
export const instrumentsFor = (gear: GearProfile, part: Part) => (gear[familyOf(part).gearKey] ?? []).filter((s) => s.trim());

/** The request's part field: left out for bass, so bass requests look exactly as they did before parts. */
export const partField = (part: Part): { part?: Part } => (part === DEFAULT_PART ? {} : { part });

/** Stamp the part on an entry's result so a tone sheet given only the result knows what it shows. */
export const withPart = (entry: CacheEntry): CacheEntry => ({ ...entry, result: { ...entry.result, part: partOf(entry.request) } });

/** One owned instrument's control settings, the same for every family. */
export interface InstrumentView {
  name: string;
  fit?: string;
  controls: ControlSetting[];
}

/** The family-specific fields of a result, read under one set of names. */
export function instrumentView(tone: ToneResult) {
  const family = familyOf(partOf(tone));
  const { keys } = family;
  const setup = (tone.setup ?? {}) as Record<string, unknown>;
  const raw = (tone as unknown as Record<string, unknown>)[keys.settings];
  const list = (raw ? [raw].flat() : []) as Record<string, unknown>[];
  return {
    family,
    best: (setup[keys.best] as string | undefined) ?? "",
    bestSource: setup[keys.bestSource] as number | undefined,
    pickupsAndTone: (setup.pickupsAndTone as string | undefined) ?? "",
    technique: (setup[keys.technique] as string | undefined) ?? "",
    /** False for results saved as a single object, before every owned instrument was listed. */
    listed: Array.isArray(raw),
    instruments: list.map((s): InstrumentView => ({ name: String(s[keys.item] ?? ""), fit: s.fit as string | undefined, controls: (s.controls as InstrumentView["controls"]) ?? [] })),
  };
}
