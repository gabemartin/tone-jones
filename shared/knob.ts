/**
 * Single source of truth for rotary controls. Every visual (range arc, draggable dial)
 * and every label is derived from the same Knob, so they cannot disagree.
 *
 * Geometry: the knob sweeps 300° clockwise from 7 o'clock (t = 0) through 12 o'clock
 * (t = 0.5) to 5 o'clock (t = 1). "ten" is a 0–10 printed scale; "clock" is hours 1–12.
 */
export type KnobUnit = "ten" | "clock";

export interface Knob {
  unit: KnobUnit;
  /** In `unit`. from === to for a single point. */
  from: number;
  to: number;
}

export const SWEEP = 300;

/** Signed degrees from 12 o'clock, -150 (7 o'clock) … +150 (5 o'clock). */
const angleOf = (unit: KnobUnit, v: number) => {
  if (unit === "ten") return -SWEEP / 2 + (v / 10) * SWEEP;
  let a = (v % 12) * 30;
  if (a > 180) a -= 360;
  return Math.min(SWEEP / 2, Math.max(-SWEEP / 2, a));
};

const toT = (unit: KnobUnit, v: number) => (angleOf(unit, v) + SWEEP / 2) / SWEEP;

export function knobRange(k: Knob) {
  const a = toT(k.unit, k.from);
  const b = toT(k.unit, k.to);
  return { t0: Math.min(a, b), t1: Math.max(a, b) };
}

const clockOf = (t: number) => {
  const h = Math.round((-SWEEP / 2 + t * SWEEP) / 30);
  return ((h % 12) + 12) % 12 || 12;
};
const tenOf = (t: number) => +(t * 10).toFixed(1);

const span = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`);

export function formatKnob(k: Knob) {
  const { t0, t1 } = knobRange(k);
  const clock = `${span(clockOf(t0), clockOf(t1))} o'clock`;
  const ten = `${span(tenOf(t0), tenOf(t1))} / 10`;
  const given = span(k.from, k.to);
  return k.unit === "clock"
    ? { primary: `${given} o'clock`, secondary: `≈ ${ten}` }
    : { primary: `${given} / 10`, secondary: `≈ ${clock}` };
}
