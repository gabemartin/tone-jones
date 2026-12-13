import type { GearProfile } from "../../shared/types";

/** Edit to match your rig. */
export const DEFAULT_GEAR: GearProfile = {
  basses: [
    "Fender Precision Bass: split-coil P pickup only, flatwound strings",
    "Fender Precision Bass: split-coil P pickup plus single-coil near the bridge (P/J)",
    "Fender Jazz Bass: two single-coil pickups",
    "Sterling by Music Man StingRay: two humbuckers (HH)",
  ],
  guitars: [
    "Squier Telecaster: two single-coil pickups, 3-way switch, volume and tone (candy apple red, black pickguard)",
    "Epiphone Les Paul: two humbuckers, 3-way toggle, two volumes and two tones (sunburst, white pickguard)",
  ],
  rig: "Focusrite Scarlett Solo into an amp sim (GarageBand)",
  altAmp: "Roland DB-500",
};
