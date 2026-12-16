/**
 * How each of the user's instruments looks, matched to its control layout (shared/instruments.ts).
 * Adding an instrument = one entry here, picked from the catalogs in instrument-spec.ts.
 * Details nobody has confirmed yet are marked "assumed" so they're easy to correct.
 */
import type { InstrumentSpec } from "./instrument-spec.js";

const FENDER_BASS_NECK = { scale: 34, frets: 20, fretboard: "rosewood", inlays: "dots" } as const;

export const MY_INSTRUMENTS: InstrumentSpec[] = [
  {
    family: "bass",
    layout: "Precision",
    body: { shape: "precision", finish: "black" },
    pickguard: { shape: "precision", material: "black" },
    neck: FENDER_BASS_NECK,
    headstock: "fender-bass",
    pickups: [{ position: "neck", type: "split-coil", cover: "black" }],
    bridge: "fender-bass",
    strings: { count: 4, wound: "flat" },
    knobs: "dome",
    hardware: "chrome",
  },
  {
    family: "bass",
    layout: "P/J",
    body: { shape: "precision", finish: "3-tone-sunburst" },
    pickguard: { shape: "precision", material: "white" },
    neck: FENDER_BASS_NECK,
    headstock: "fender-bass",
    pickups: [
      { position: "neck", type: "split-coil", cover: "black" },
      { position: "bridge", type: "jazz-single", cover: "black" },
    ],
    bridge: "fender-bass",
    strings: { count: 4, wound: "round" },
    knobs: "dome",
    hardware: "chrome",
  },
  {
    family: "bass",
    layout: "Jazz",
    body: { shape: "jazz", finish: "olympic-white" },
    pickguard: { shape: "jazz", material: "tortoise" },
    neck: FENDER_BASS_NECK,
    headstock: "fender-bass",
    pickups: [
      { position: "neck", type: "jazz-single", cover: "black" },
      { position: "bridge", type: "jazz-single", cover: "black" },
    ],
    bridge: "fender-bass",
    strings: { count: 4, wound: "round" },
    knobs: "dome",
    controlPlate: true,
    hardware: "chrome",
  },
  {
    family: "bass",
    layout: "StingRay HH",
    body: { shape: "stingray", finish: "candy-apple-red" },
    pickguard: { shape: "stingray", material: "white" },
    neck: { scale: 34, frets: 21, fretboard: "maple", inlays: "dots" },
    headstock: "musicman-3-1",
    pickups: [
      { position: "neck", type: "bass-humbucker", cover: "black" },
      { position: "bridge", type: "bass-humbucker", cover: "black" },
    ],
    bridge: "musicman-bass",
    strings: { count: 4, wound: "round" },
    knobs: "dome",
    controlPlate: true,
    hardware: "chrome",
  },
  {
    // Squier Telecaster. Maple fretboard assumed.
    family: "guitar",
    layout: "Telecaster",
    body: { shape: "tele", finish: "candy-apple-red" },
    pickguard: { shape: "tele", material: "black" },
    neck: { scale: 25.5, frets: 21, fretboard: "maple", inlays: "dots" },
    headstock: "fender-small",
    pickups: [
      { position: "neck", type: "single", cover: "chrome" },
      { position: "bridge", type: "single", cover: "open", slant: -8 },
    ],
    bridge: "tele-ashtray",
    strings: { count: 6, wound: "round" },
    knobs: "dome",
    controlPlate: true,
    hardware: "chrome",
  },
  {
    // Epiphone Les Paul. Burst color, covered pickups and headstock era assumed.
    family: "guitar",
    layout: "Les Paul",
    body: { shape: "les-paul", finish: "heritage-cherry-sunburst", binding: "cream" },
    pickguard: { shape: "les-paul", material: "white" },
    neck: { scale: 24.75, frets: 22, fretboard: "rosewood", inlays: "trapezoids", binding: true },
    headstock: "gibson-open-book",
    pickups: [
      { position: "neck", type: "humbucker", cover: "chrome", ring: "cream" },
      { position: "bridge", type: "humbucker", cover: "chrome", ring: "cream" },
    ],
    bridge: "tune-o-matic",
    strings: { count: 6, wound: "round" },
    knobs: "top-hat",
    knobRows: 2,
    hardware: "chrome",
  },
  {
    // Sterling by Music Man Cutlass HSS, Intro Series (CT20HSS).
    family: "guitar",
    layout: "Cutlass HSS",
    body: { shape: "cutlass", finish: "white" },
    pickguard: { shape: "cutlass", material: "white" },
    neck: { scale: 25.5, frets: 22, fretboard: "maple", inlays: "dots" },
    headstock: "musicman-4-2",
    pickups: [
      { position: "neck", type: "single", cover: "white" },
      { position: "middle", type: "single", cover: "white" },
      { position: "bridge", type: "humbucker", cover: "white" },
    ],
    bridge: "strat-trem",
    strings: { count: 6, wound: "round" },
    knobs: "skirted",
    hardware: "chrome",
  },
];

export const specForLayout = (layout?: string) => MY_INSTRUMENTS.find((s) => s.layout === layout);
