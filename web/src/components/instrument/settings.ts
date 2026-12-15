/**
 * Reads a tone's control settings for the drawing: where each knob points, which selector
 * position is picked, and which pickups are on. Works from control names and selector labels in
 * shared/instruments.ts, so any instrument with a layout gets them.
 */
import type { ControlSetting } from "../../../../shared/types";
import { layoutFor } from "../../../../shared/instruments";
import { PICKUP_TYPES, type InstrumentSpec, type PickupSpec } from "../../../../shared/instrument-spec";
import { knobRange } from "../../../../shared/knob";

export type Settings = { controls: ControlSetting[] };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const find = (s: Settings | undefined, name: string) => s?.controls.find((c) => norm(c.control) === norm(name));

/** 0–1 knob position; null when the tone doesn't set it. */
export function knobT(s: Settings | undefined, name: string): number | null {
  const k = find(s, name)?.knob;
  if (!k) return null;
  const { t0, t1 } = knobRange(k);
  return (t0 + t1) / 2;
}

const ALIASES: Record<PickupSpec["position"], RegExp> = { neck: /neck|rhythm/i, middle: /middle/i, bridge: /bridge|treble/i };

/** The selected selector label ("Bridge", "Rhythm", "Both"); null when the tone doesn't set it. */
function selectedLabel(spec: InstrumentSpec, s?: Settings) {
  const selector = layoutFor(spec.layout, spec.family)?.controls.find((c) => c.kind === "selector");
  const pos = selector && find(s, selector.name)?.position;
  return selector && pos ? (selector.labels?.[pos - 1] ?? null) : null;
}

/** The selected selector position, 0-based; null when the tone doesn't set it. */
export function selectedIndex(spec: InstrumentSpec, s?: Settings): number | null {
  const selector = layoutFor(spec.layout, spec.family)?.controls.find((c) => c.kind === "selector");
  const pos = selector && find(s, selector.name)?.position;
  return selector && pos && pos <= (selector.labels?.length ?? 0) ? pos - 1 : null;
}

/** A pickup is off when the selector leaves it out or its own volume ("Neck volume", "J volume") is at 0. */
export function pickupOn(spec: InstrumentSpec, p: PickupSpec, s?: Settings): boolean {
  const label = selectedLabel(spec, s);
  const named = spec.pickups.some((q) => label && ALIASES[q.position].test(label));
  if (label && named && !ALIASES[p.position].test(label)) return false;
  for (const alias of [p.position, PICKUP_TYPES[p.type].short]) {
    const t = knobT(s, `${alias} volume`);
    if (t !== null && t <= 0.02) return false;
  }
  return true;
}
