/**
 * What an instrument looks like, as data: body, finish, pickguard, neck, headstock, pickups, bridge
 * and hardware. One InstrumentSpec draws one bass or guitar (web/src/components/instrument), so a new
 * instrument is a small entry in shared/my-instruments.ts, built from the catalogs below.
 *
 * Every catalog is a plain record of id → description, so a future builder UI can list the choices
 * (labels, which family they suit) without knowing how they are drawn. Geometry lives with the
 * drawing code, keyed by the same ids.
 */
import type { FamilyId } from "./parts.js";

/** Body outlines. Each one has a matching outline, pickup slots and control spots in bodies.ts. */
export const BODY_SHAPES = {
  tele: { label: "Telecaster", family: "guitar", note: "Single cutaway slab, flat top." },
  strat: { label: "Stratocaster", family: "guitar", note: "Offset double cutaway, contoured." },
  "les-paul": { label: "Les Paul", family: "guitar", note: "Single cutaway, carved top." },
  cutlass: { label: "Cutlass", family: "guitar", note: "Music Man offset double cutaway, Strat-like with a shorter, rounder upper horn." },
  sg: { label: "SG", family: "guitar", note: "Thin double cutaway with pointed horns, beveled edges." },
  precision: { label: "Precision Bass", family: "bass", note: "Offset double cutaway, long upper horn." },
  jazz: { label: "Jazz Bass", family: "bass", note: "Offset waist, narrower than a P." },
  stingray: { label: "StingRay", family: "bass", note: "Round body, short upper horn." },
} as const satisfies Record<string, { label: string; family: FamilyId; note: string }>;
export type BodyShape = keyof typeof BODY_SHAPES;

/** Pickguard outlines. `body` is the outline each was cut for; they don't fit other bodies. */
export const PICKGUARD_SHAPES = {
  tele: { label: "Telecaster", body: "tele" },
  strat: { label: "Stratocaster (11-hole)", body: "strat" },
  "les-paul": { label: "Les Paul (raised)", body: "les-paul" },
  cutlass: { label: "Cutlass", body: "cutlass" },
  "sg-batwing": { label: "SG batwing", body: "sg" },
  precision: { label: "Precision Bass", body: "precision" },
  jazz: { label: "Jazz Bass", body: "jazz" },
  stingray: { label: "StingRay", body: "stingray" },
} as const satisfies Record<string, { label: string; body: BodyShape }>;
export type PickguardShape = keyof typeof PICKGUARD_SHAPES;

export const GUARD_MATERIALS = {
  black: { label: "Black" },
  white: { label: "White" },
  cream: { label: "Cream" },
  tortoise: { label: "Red tortoise" },
  mint: { label: "Mint green" },
} as const;
export type GuardMaterial = keyof typeof GUARD_MATERIALS;

/**
 * Headstock shapes, recorded for each instrument but not drawn yet: the art crops the neck before the
 * nut. When a full-length view is added, each id gets an outline here like the bodies have.
 */
export const HEADSTOCKS = {
  "fender-small": { label: "Fender small (6 in line)", tuners: "6 in line", angle: "flat", seenOn: "Telecaster, '50s/'60s Stratocaster, Squier Tele/Strat", note: "Rounded paddle; Tele is narrower with no flared tip, Strat flares at the end. One or two string trees." },
  "fender-large": { label: "Fender large (6 in line)", tuners: "6 in line", angle: "flat", seenOn: "'70s Stratocaster, some Squier", note: "Big CBS-era Strat paddle." },
  "gibson-open-book": { label: "Gibson open book (3+3)", tuners: "3 + 3", angle: "angled", seenOn: "Les Paul, SG, ES-335, Epiphone Inspired by Gibson", note: "Notched 'open book' top edge, 17° back-angle, truss rod cover." },
  "epiphone-clipped-ear": { label: "Epiphone clipped ear (3+3)", tuners: "3 + 3", angle: "angled", seenOn: "Older Epiphone Les Paul and SG", note: "Like the open book with the top corners clipped." },
  "musicman-4-2": { label: "Music Man (4+2)", tuners: "4 + 2", angle: "flat", seenOn: "Cutlass, Silhouette, Sterling guitars", note: "Rounded paddle, four tuners on top and two below; string tree for the high strings." },
  "fender-bass": { label: "Fender bass (4 in line)", tuners: "4 in line", angle: "flat", seenOn: "Precision, Jazz", note: "Large paddle with a flared tip; one string tree." },
  "musicman-3-1": { label: "Music Man (3+1)", tuners: "3 + 1", angle: "flat", seenOn: "StingRay", note: "Three tuners on top, one (G) below; no string tree." },
} as const satisfies Record<string, { label: string; tuners: string; angle: "flat" | "angled"; seenOn: string; note: string }>;
export type HeadstockShape = keyof typeof HEADSTOCKS;

/**
 * A finish. `solid` is one color (metallic adds flake and a brighter center); `burst` fades from the
 * center color out to the edge color through the middle colors; `top` adds a figured maple top.
 */
export type Finish = { label: string } & (
  | { kind: "solid"; color: string; metallic?: boolean }
  | { kind: "burst"; colors: readonly string[]; top?: "plain" | "flame" }
);

/** Common finishes by name. A spec can use one of these or its own Finish. */
export const FINISHES = {
  "candy-apple-red": { label: "Candy apple red", kind: "solid", color: "#b5101c", metallic: true },
  black: { label: "Black", kind: "solid", color: "#141416" },
  "olympic-white": { label: "Olympic white", kind: "solid", color: "#ece5d3" },
  white: { label: "White", kind: "solid", color: "#f3f1ea" },
  natural: { label: "Natural", kind: "solid", color: "#c99c62" },
  "3-tone-sunburst": { label: "3-tone sunburst", kind: "burst", colors: ["#f3b63d", "#d06d14", "#7a1e0a", "#1a0703"] },
  "vintage-sunburst": { label: "Vintage sunburst", kind: "burst", colors: ["#f2b544", "#d98a22", "#8c3a10", "#2a0e05"], top: "flame" },
  "heritage-cherry-sunburst": { label: "Heritage cherry sunburst", kind: "burst", colors: ["#f0a640", "#d0601c", "#8e0f12", "#3c0508"], top: "flame" },
} as const satisfies Record<string, Finish>;
export type FinishName = keyof typeof FINISHES;

/** `label` reads after a position ("Neck humbucker"); `short` builds the config badge ("PJ", "HH", "SS"). */
export const PICKUP_TYPES = {
  single: { label: "single-coil", short: "S", family: "guitar" },
  humbucker: { label: "humbucker", short: "H", family: "guitar" },
  p90: { label: "P-90", short: "P90", family: "guitar" },
  "split-coil": { label: "split-coil P", short: "P", family: "bass" },
  "jazz-single": { label: "J single-coil", short: "J", family: "bass" },
  "bass-humbucker": { label: "humbucker", short: "H", family: "bass" },
} as const satisfies Record<string, { label: string; short: string; family: FamilyId }>;
export type PickupType = keyof typeof PICKUP_TYPES;

/** chrome/nickel: metal cover (a single-coil's poles hidden, a humbucker's screw poles showing); open: bare bobbins. */
export type PickupCover = "chrome" | "black" | "white" | "cream" | "open";

export type PickupPosition = "neck" | "middle" | "bridge";

export interface PickupSpec {
  position: PickupPosition;
  type: PickupType;
  cover: PickupCover;
  /** Degrees; negative tilts the treble side toward the bridge (Tele/Strat bridge pickups). */
  slant?: number;
  /** Mounting ring color for humbuckers; none = mounted straight to the guard. */
  ring?: "cream" | "black";
}

export const BRIDGES = {
  // plate: the bridge is a chrome plate the bridge pickup sits in.
  "tele-ashtray": { label: "Tele plate, 3 barrel saddles", family: "guitar", plate: true },
  "strat-trem": { label: "Strat tremolo, 6 saddles", family: "guitar" },
  "tune-o-matic": { label: "Tune-o-matic and stopbar", family: "guitar" },
  "fender-bass": { label: "Fender 4-saddle bass bridge", family: "bass" },
  "musicman-bass": { label: "Music Man string-through plate", family: "bass" },
} as const satisfies Record<string, { label: string; family: FamilyId; plate?: boolean }>;
export type BridgeType = keyof typeof BRIDGES;

export const KNOB_STYLES = {
  dome: { label: "Chrome dome" },
  "top-hat": { label: "Gold top hat" },
  skirted: { label: "Skirted plastic (Strat)" },
} as const;
export type KnobStyle = keyof typeof KNOB_STYLES;

export type Fretboard = "maple" | "rosewood" | "ebony";
export type Inlays = "dots" | "trapezoids" | "blocks";

export interface InstrumentSpec {
  family: FamilyId;
  /** Control layout label in shared/instruments.ts: which knobs and selector the tone sets. */
  layout: string;
  body: { shape: BodyShape; finish: FinishName | Finish; binding?: "cream" | "white" };
  pickguard?: { shape: PickguardShape; material: GuardMaterial };
  neck: { scale: number; frets: number; fretboard: Fretboard; inlays: Inlays; binding?: boolean };
  /** Recorded, not drawn yet. */
  headstock: HeadstockShape;
  /** Neck to bridge. */
  pickups: PickupSpec[];
  bridge: BridgeType;
  strings: { count: 4 | 6; wound: "round" | "flat" };
  knobs: KnobStyle;
  /** The knobs and selector sit on a chrome control plate (Tele, Jazz, StingRay). */
  controlPlate?: boolean;
  /** Rows the knobs sit in, filled in layout order (a Les Paul's 2 x 2 is 2). Default 1. */
  knobRows?: 1 | 2;
  hardware: "chrome" | "nickel" | "gold";
}

/** Resolve a finish given by name or inline. */
export const finishOf = (f: FinishName | Finish): Finish => (typeof f === "string" ? FINISHES[f] : f);

/** "Candy apple red · black guard": the caption under the drawing. */
export const lookLabel = (spec: InstrumentSpec) =>
  [finishOf(spec.body.finish).label, spec.pickguard && `${GUARD_MATERIALS[spec.pickguard.material].label.toLowerCase()} guard`, spec.strings.wound === "flat" && "flats"]
    .filter(Boolean)
    .join(" · ");
