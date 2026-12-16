/**
 * The gear a fresh install starts with. Edit it in the app (My gear); the API saves your changes
 * to .cache/gear.json, which wins over this file.
 */
import { toGearProfile, type Gear } from "./gear.js";

export const DEFAULT_SETUP: Gear = {
  instruments: [
    { id: "p-bass-flats", family: "bass", make: "Fender", model: "Precision Bass", pickups: "split-coil P pickup only", strings: "flatwound strings", layout: "Precision", finish: "Black, black pickguard" },
    { id: "p-bass-pj", family: "bass", make: "Fender", model: "Precision Bass", pickups: "split-coil P pickup plus single-coil near the bridge (P/J)", layout: "P/J", finish: "3-tone sunburst, white pickguard; roundwound strings" },
    { id: "jazz-bass", family: "bass", make: "Fender", model: "Jazz Bass", pickups: "two single-coil pickups", layout: "Jazz", finish: "Olympic white, red tortoise pickguard; roundwound strings" },
    { id: "stingray", family: "bass", make: "Sterling by Music Man", model: "StingRay", pickups: "two humbuckers (HH)", layout: "StingRay HH", finish: "Candy apple red, white pickguard; roundwound strings" },
    { id: "telecaster", family: "guitar", make: "Squier", model: "Telecaster", pickups: "two single-coil pickups (standard)", layout: "Telecaster", finish: "Candy apple red, black pickguard" },
    { id: "les-paul", family: "guitar", make: "Epiphone", model: "Les Paul", pickups: "two humbuckers (standard)", layout: "Les Paul", finish: "Sunburst, white pickguard" },
    { id: "cutlass", family: "guitar", make: "Sterling by Music Man", model: "Cutlass HSS", pickups: "humbucker at the bridge, single-coils in the middle and neck (HSS)", strings: "nickel 9–42", scale: '25.5" scale, maple board, vintage tremolo', layout: "Cutlass HSS", finish: "White, white pickguard, maple neck", year: "Intro Series" },
  ],
  rig: "Focusrite Scarlett Solo into an amp sim (GarageBand)",
  altAmp: "Roland DB-500",
};

/** The default gear as a lookup sends it. */
export const DEFAULT_GEAR = toGearProfile(DEFAULT_SETUP);
