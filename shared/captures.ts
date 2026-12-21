/**
 * Neural Amp Modeler (NAM) captures of real gear, curated once per piece of gear so every song that
 * used that gear shares the same picks. A song lists the gear it was recorded with (ToneResult.realRig);
 * namPlan() matches each piece to its captures here, so links never come from a model's answer.
 * Adding gear = one entry in GEAR. Swapping a pick = reordering its captures (the first is the pick).
 */
import type { ToneResult } from "./types.js";

/** Where a capture sits in the NAM chain. A full rig covers amp and cab in one file. */
export type CaptureSlot = "pedal" | "amp" | "full-rig" | "cab-ir";

/** One capture pack on TONE3000. */
export interface Capture {
  title: string;
  creator: string;
  /** TONE3000 tone page. Files are T3K licensed: link to them, never re-host them. */
  url: string;
  slot: CaptureSlot;
  /** The model (or IR) to pick inside the pack, named as TONE3000 lists it. */
  model: string;
  /** Optional short tip on the model choice, e.g. "VOL5 if it breaks up too early". */
  tip?: string;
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
        model: "Si Fuzz Face Clone BC109C #5",
        tip: "The pack has five fuzz settings, #1 to #5. Try each and keep the one that sustains best.",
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
        model: "Hiwatt DR 103 VOL8",
        tip: "Use VOL5 if it breaks up too much under the fuzz.",
        why: "Same model and era; the louder volume models keep the clean headroom the fuzz needs.",
      },
      {
        title: "Hiwatt DR103 Linked Inputs Master 10",
        creator: "pinkflor",
        url: "https://www.tone3000.com/tones/hiwatt-dr103-linked-inputs-master-10-6236",
        slot: "amp",
        model: "HIWATT 12-12-10 norm -6 1500 epoches",
        why: "Captured with linked inputs and published knob settings (volume at 12 o'clock).",
      },
      {
        title: "HiWatt DR103 + Fane speakers + SM57",
        creator: "cycle",
        url: "https://www.tone3000.com/tones/hiwatt-dr103-fane-speakers-sm57-full-rig-2711",
        slot: "full-rig",
        model: "HiWatt_full_rig_2",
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
        model: "Hiwatt 4x12 Fane PL 50 sm57",
        why: "A Fane-loaded 4x12, the closest match to Gilmour's WEM/Fane cabs.",
      },
    ],
  },
} as const satisfies Record<string, GearDef>;

export type GearId = keyof typeof GEAR;
export const isGearId = (v: unknown): v is GearId => typeof v === "string" && v in GEAR;

/** The free NAM plug-in's download page. */
export const NAM_DOWNLOAD = "https://www.neuralampmodeler.com/gateway";

/** One NAM plug-in on the track: a model, plus the cab IR loaded into its IR slot when one follows it. */
export interface NamStep {
  model: Capture;
  ir?: Capture;
  /** The original gear these captures stand in for. */
  gear: string[];
  /** Other packs to try for the same gear. */
  alternates: Capture[];
  why: string[];
  /** Source checks for the gear, when a source names it for the song. */
  sources: number[];
}

/** Gear the library has no capture for yet. */
export interface NamGap { gear: string; why?: string }

/**
 * The song's real rig as plug-in steps, in signal order. A cab IR rides in the IR slot of the NAM
 * before it, so it joins that step instead of taking its own plug-in.
 */
export function namPlan(tone: ToneResult): { steps: NamStep[]; gaps: NamGap[] } {
  const steps: NamStep[] = [];
  const gaps: NamGap[] = [];
  for (const g of tone.realRig ?? []) {
    const def: GearDef | undefined = isGearId(g.gear) ? GEAR[g.gear] : undefined;
    const [pick, ...alternates] = def?.captures ?? [];
    if (!def || !pick) {
      gaps.push({ gear: def?.name ?? g.gear, why: g.why });
      continue;
    }
    const last = steps.at(-1);
    const target = pick.slot === "cab-ir" && last && last.model.slot === "amp" && !last.ir ? last : undefined;
    if (target) {
      target.ir = pick;
      target.gear.push(def.name);
      target.alternates.push(...alternates);
    } else {
      steps.push({ model: pick, gear: [def.name], alternates, why: [], sources: [] });
    }
    const step = target ?? steps.at(-1)!;
    if (g.why) step.why.push(g.why);
    if (g.source) step.sources.push(g.source);
  }
  return { steps, gaps };
}

/** Every pack the plan downloads, in order. */
export const namFiles = (steps: NamStep[]) => steps.flatMap((s) => (s.ir ? [s.model, s.ir] : [s.model]));
