/**
 * The user's gear as structured records, and how it becomes the GearProfile a lookup sends.
 * Instruments are edited in the UI (My gear) and stored by the API in .cache/gear.json, so the
 * browser and the import scripts read the same list.
 *
 * Only "sound" fields go into the text the lookup sees (and so into the cache key). Looks and
 * history fields are for you and the UI. A bass entry with no sound extras produces exactly the
 * line it always did, so saved bass tones keep their keys.
 */
import { describeControls, layoutFor, layoutsOf } from "./instruments.js";
import { FAMILIES, type FamilyId } from "./parts.js";
import type { GearProfile } from "./types.js";

export const CUSTOM_LAYOUT = "custom";

export interface Instrument {
  id: string;
  family: FamilyId;
  make: string;
  model: string;
  /** Pickup configuration, e.g. "two single-coil pickups". */
  pickups: string;
  /** A control layout label from shared/instruments.ts, or "custom" with `controls` described. */
  layout: string;
  /** Required for a custom layout: every knob and switch, e.g. "volume, tone, 3-way blade". */
  controls?: string;
  strings?: string;
  scale?: string;
  electronics?: string;
  setup?: string;
  notes?: string;
  finish?: string;
  year?: string;
}

export interface Gear {
  instruments: Instrument[];
  rig: string;
  altAmp?: string;
}

type Key = Exclude<keyof Instrument, "id" | "family">;

export interface FieldDef<K extends string = string> {
  key: K;
  label: string;
  /** Example text; per family when bass and guitar examples differ. */
  placeholder?: string | Partial<Record<FamilyId, string>>;
  hint?: string;
  kind?: "text" | "textarea" | "select";
  /** Must be filled in for every instrument. */
  required?: boolean;
  /** Must be filled in when adding a new instrument (existing ones were entered before these existed). */
  requiredWhenNew?: boolean;
  /** Required only while another field has this value, e.g. controls when layout is Other. */
  requiredIf?: { key: K; equals: string };
  /** Sent to the lookup as part of the instrument's line. Changing it changes future cache keys. */
  sound?: boolean;
  group: "Instrument" | "Sound" | "Context";
}

/**
 * Every instrument field, in dialog order. The edit dialog, validation and the lookup line are all
 * driven from this list, so a new field is one entry here.
 */
export const INSTRUMENT_FIELDS: FieldDef<Key>[] = [
  { key: "make", label: "Make", placeholder: { bass: "Fender", guitar: "Gibson" }, required: true, group: "Instrument" },
  { key: "model", label: "Model", placeholder: { bass: "Precision Bass", guitar: "SG Special" }, required: true, group: "Instrument" },
  { key: "pickups", label: "Pickups", placeholder: { bass: "split-coil P pickup plus a bridge single-coil", guitar: "two P-90 single-coils" }, required: true, sound: true, group: "Instrument" },
  { key: "layout", label: "Controls", kind: "select", required: true, group: "Instrument", hint: "Pick the layout that matches the knobs and switches, or Other to describe them." },
  { key: "controls", label: "Describe the controls", placeholder: { bass: "volume, tone", guitar: "two volumes, two tones, 3-way toggle" }, requiredIf: { key: "layout", equals: CUSTOM_LAYOUT }, group: "Instrument", hint: "Every knob and switch, in order." },
  { key: "strings", label: "Strings", placeholder: { bass: "roundwound 45–105", guitar: "nickel 10–46" }, requiredWhenNew: true, sound: true, group: "Sound" },
  { key: "scale", label: "Scale and neck", placeholder: { bass: '34" long scale, maple board', guitar: '24.75" scale, rosewood board' }, requiredWhenNew: true, sound: true, group: "Sound" },
  { key: "electronics", label: "Electronics and mods", placeholder: { bass: "active preamp, pickup swap", guitar: "coil split, treble bleed, pickup swap" }, sound: true, group: "Context" },
  { key: "setup", label: "Setup and playing", placeholder: { bass: "low action, plays with a pick", guitar: "low action, half-step down, heavy pick" }, kind: "textarea", sound: true, group: "Context" },
  { key: "notes", label: "Notes for the lookup", placeholder: "Anything else that shapes the sound", kind: "textarea", sound: true, group: "Context" },
  { key: "finish", label: "Finish and look", placeholder: { bass: "3-tone sunburst, white pickguard", guitar: "cherry red, black pickguard" }, group: "Context", hint: "For you only; not sent to the lookup." },
  { key: "year", label: "Year or origin", placeholder: "2019, Mexico", group: "Context", hint: "For you only; not sent to the lookup." },
];

export const RIG_FIELDS: FieldDef<"rig" | "altAmp">[] = [
  { key: "rig", label: "Rig", placeholder: "Focusrite Scarlett Solo into GarageBand", required: true, sound: true, group: "Instrument" },
  { key: "altAmp", label: "Alt amp (bass)", placeholder: "Roland DB-500", sound: true, group: "Instrument", hint: "Also get settings for this amp on bass tones." },
];

/** Whether a field must be filled in, given the current values. */
export function isRequired<K extends string>(f: FieldDef<K>, values: Partial<Record<K, string>>, isNew: boolean) {
  return !!(f.required || (isNew && f.requiredWhenNew) || (f.requiredIf && values[f.requiredIf.key] === f.requiredIf.equals));
}

/** The fields with placeholders resolved for one family. */
export const fieldsFor = <K extends string>(fields: FieldDef<K>[], family: FamilyId): FieldDef<K>[] =>
  fields.map((f) => (typeof f.placeholder === "object" ? { ...f, placeholder: f.placeholder[family] } : f));

/** Missing required fields, as messages. Empty when the record can be saved. */
export function missingFields<K extends string>(fields: FieldDef<K>[], values: Partial<Record<K, string>>, isNew: boolean) {
  return fields.filter((f) => isRequired(f, values, isNew) && !values[f.key]?.trim()).map((f) => `${f.label} is required`);
}

export const instrumentName = (i: Pick<Instrument, "make" | "model">) => `${i.make.trim()} ${i.model.trim()}`.trim();

/** Layout choices for a family, for the Controls menu. */
export const layoutOptions = (family: FamilyId) => [
  ...layoutsOf(family).map((l) => ({ value: l.label, label: `${l.label}: ${l.controls.map((c) => c.name).join(", ")}` })),
  { value: CUSTOM_LAYOUT, label: "Other (describe the controls)" },
];

/**
 * The line the lookup sees for one instrument: "Make Model: pickups, strings, …". Controls are added
 * when the name alone won't find the chosen layout, so the prompt always knows the real controls.
 */
export function gearLine(i: Instrument): string {
  const sound = INSTRUMENT_FIELDS.filter((f) => f.sound).map((f) => i[f.key]?.trim()).filter(Boolean);
  const line = `${instrumentName(i)}: ${sound.join(", ")}`;
  const preset = i.layout === CUSTOM_LAYOUT ? undefined : layoutsOf(i.family).find((l) => l.label === i.layout);
  // The prompt finds a layout by matching this line, as it always has.
  const controls =
    i.layout === CUSTOM_LAYOUT ? i.controls?.trim() && `controls: ${i.controls.trim()}`
    : preset && layoutFor(line, i.family)?.label !== preset.label ? describeControls(preset.label, i.family)
    : undefined;
  return controls ? `${line}, ${controls}` : line;
}

/** Problems that block saving an instrument; empty when it can be saved. */
export const instrumentErrors = (i: Instrument, isNew: boolean) => missingFields(INSTRUMENT_FIELDS, i as Partial<Record<Key, string>>, isNew);

/** The GearProfile a lookup sends. Key order matters: bass hashes { basses, rig, altAmp }. */
export function toGearProfile(gear: Gear): GearProfile {
  const lines = (family: FamilyId) => gear.instruments.filter((i) => i.family === family).map(gearLine);
  const byFamily = Object.fromEntries((Object.keys(FAMILIES) as FamilyId[]).map((f) => [FAMILIES[f].gearKey, lines(f)])) as Pick<GearProfile, "basses" | "guitars">;
  return {
    basses: byFamily.basses,
    guitars: byFamily.guitars,
    rig: gear.rig,
    ...(gear.altAmp?.trim() ? { altAmp: gear.altAmp } : {}),
  };
}

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/** Accept a stored or posted gear object, keeping only known fields. Returns null when unusable. */
export function parseGear(raw: unknown): Gear | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  if (!Array.isArray(g.instruments) || typeof g.rig !== "string") return null;
  const instruments: Instrument[] = [];
  for (const item of g.instruments as Record<string, unknown>[]) {
    const family = str(item?.family);
    if (!family || !(family in FAMILIES)) return null;
    const inst: Instrument = { id: str(item.id) || newId(), family: family as FamilyId, make: str(item.make) ?? "", model: str(item.model) ?? "", pickups: str(item.pickups) ?? "", layout: str(item.layout) ?? CUSTOM_LAYOUT };
    for (const f of INSTRUMENT_FIELDS) {
      const v = str(item[f.key]);
      if (v !== undefined && !(f.key in inst)) (inst as unknown as Record<string, string>)[f.key] = v;
    }
    instruments.push(inst);
  }
  return { instruments, rig: g.rig, ...(str(g.altAmp) ? { altAmp: str(g.altAmp) } : {}) };
}

export const newId = () => Math.random().toString(36).slice(2, 10);
