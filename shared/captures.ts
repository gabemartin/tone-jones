/**
 * Neural Amp Modeler (NAM) captures of real gear, curated once per piece of gear so every song that
 * used that gear shares the same picks. A song lists the gear it was recorded with (ToneResult.realRig);
 * namRig() matches each piece to its captures here, so links never come from a model's answer.
 * Adding gear = one entry in GEAR. Swapping a pick = reordering its captures (the first is the pick).
 */
import type { ToneResult } from "./types.js";

/** Where a capture sits in the NAM chain. A full rig covers amp and cab in one file. */
export type CaptureSlot = "pedal" | "amp" | "full-rig" | "cab-ir";

export const SLOT_LABELS: Record<CaptureSlot, string> = {
  pedal: "Pedal capture",
  amp: "Amp capture",
  "full-rig": "Amp + cab capture",
  "cab-ir": "Cab IR",
};

/** One capture pack on TONE3000. */
export interface Capture {
  title: string;
  creator: string;
  /** TONE3000 tone page. Files are T3K licensed: link to them, never re-host them. */
  url: string;
  slot: CaptureSlot;
  /** Which file in the pack to load, and anything to set on it. A few words. */
  load: string;
  /** One short sentence on why it fits this gear. */
  why: string;
}

export interface GearDef {
  /** The real gear, as players name it. */
  name: string;
  /** Best pick first; the rest are alternates. */
  captures: Capture[];
}

export const GEAR = {
  "fuzz-face-silicon": {
    name: "Dallas Arbiter Fuzz Face (silicon)",
    captures: [
      {
        title: "Silicon Fuzz Face Clone (BC109C)",
        creator: "kosmicaudio",
        url: "https://www.tone3000.com/tones/silicon-fuzz-face-clone-bc109c-29887",
        slot: "pedal",
        load: "High-fuzz model, IR off",
        why: "A silicon Fuzz Face, the type Gilmour used in the early 70s. Pedal only, so it drives the amp capture like the real pedal.",
      },
    ],
  },
  "hiwatt-dr103": {
    name: "Hiwatt DR103 Custom 100",
    captures: [
      {
        title: "Hiwatt Custom 100 DR 103 1974",
        creator: "daweed",
        url: "https://www.tone3000.com/tones/hiwatt-custom-100-dr-103-1974-6233",
        slot: "amp",
        load: "VOL5 or VOL8 model",
        why: "Same model and era; the louder volume models keep the clean headroom the fuzz needs.",
      },
      {
        title: "Hiwatt DR103 Linked Inputs Master 10",
        creator: "pinkflor",
        url: "https://www.tone3000.com/tones/hiwatt-dr103-linked-inputs-master-10-6236",
        slot: "amp",
        load: "Add a cab IR",
        why: "Captured with linked inputs and published knob settings (volume at 12 o'clock).",
      },
      {
        title: "HiWatt DR103 + Fane speakers + SM57",
        creator: "cycle",
        url: "https://www.tone3000.com/tones/hiwatt-dr103-fane-speakers-sm57-full-rig-2711",
        slot: "full-rig",
        load: "No cab IR needed",
        why: "A 1972 amp and Fane cab in one file: the simplest setup.",
      },
    ],
  },
  "hiwatt-fane-4x12": {
    name: "4x12 cab with Fane speakers",
    captures: [
      {
        title: "Hiwatt Cab 4x12 Fane 50 Purple Label",
        creator: "wendycabs",
        url: "https://www.tone3000.com/tones/hiwatt-cab-4x12-fane-50-purple-label-1684",
        slot: "cab-ir",
        load: "Load in the amp's IR slot",
        why: "A Fane-loaded 4x12, the closest match to Gilmour's WEM/Fane cabs.",
      },
    ],
  },
} as const satisfies Record<string, GearDef>;

export type GearId = keyof typeof GEAR;
export const isGearId = (v: unknown): v is GearId => typeof v === "string" && v in GEAR;

/** One piece of the original rig with the captures picked for it. No captures = not curated yet. */
export interface NamSlot {
  gear: string;
  pick?: Capture;
  alternates: Capture[];
  why?: string;
  source?: number;
}

/** The song's real rig, in signal order, matched to curated captures. Empty when the tone lists no rig. */
export function namRig(tone: ToneResult): NamSlot[] {
  return (tone.realRig ?? []).map((g) => {
    const def: GearDef | undefined = isGearId(g.gear) ? GEAR[g.gear] : undefined;
    const [pick, ...alternates] = def?.captures ?? [];
    return { gear: def?.name ?? g.gear, pick, alternates, why: g.why, source: g.source };
  });
}
