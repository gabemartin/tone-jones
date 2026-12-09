import { SWEEP, knobRange, type Knob } from "../../../shared/knob";

// t ∈ [0,1] → degrees from 12 o'clock, same geometry as the Watermelon dial.
const angle = (t: number) => -SWEEP / 2 + t * SWEEP;
const pt = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = pt(cx, cy, r, a0);
  const [x1, y1] = pt(cx, cy, r, a1);
  return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

/** Read-only knob showing the target range as a highlighted arc. */
export function KnobGlyph({ knob, size = 76 }: { knob: Knob; size?: number }) {
  const c = 20;
  const { t0, t1 } = knobRange(knob);
  const a0 = angle(t0);
  const a1 = Math.max(angle(t1), a0 + 0.1);
  const mid = (a0 + angle(t1)) / 2;
  const [px, py] = pt(c, c, 10, mid);
  const [qx, qy] = pt(c, c, 4, mid);
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="shrink-0">
      <path d={arc(c, c, 16, angle(0), angle(1))} fill="none" className="stroke-border" strokeWidth="3" strokeLinecap="round" />
      <path d={arc(c, c, 16, a0, a1)} fill="none" className="stroke-primary" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx={c} cy={c} r="11" className="fill-secondary stroke-border" strokeWidth="1" />
      <line x1={qx} y1={qy} x2={px} y2={py} className="stroke-foreground" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
