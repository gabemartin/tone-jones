/**
 * A one-color outline of the whole instrument (body, neck, headstock), lying flat with the neck to the
 * right like the thumbnail: a glyph that says "StingRay" or "Les Paul" before the name is read.
 * Shapes are rough on purpose; each body sits in x 0–36, y 0–32 with the neck centered on y 16.
 */
import type { BodyShape, HeadstockShape, InstrumentSpec } from "../../../../shared/instrument-spec";
import { BODY_SHAPES } from "../../../../shared/instrument-spec";

/** Body outlines. The bass side is up, so the longer upper horn on Fender offsets points up-right. */
const BODY: Record<BodyShape, string> = {
  tele: "M35 13 L35 6 C31 3 25 3.5 19 4.5 C11 3 2 4 1 10 L1 22 C2 28 11 29.5 19 28 C23 27.5 26 27 28 25 C30 22.5 32 20 35 19 Z",
  strat: "M34 13 C35 9 38 5 39 3 C36 1.5 31 4.5 27 5.5 C20 3 11 2 5 5 C0.5 8 0 13 1.5 16 C0 20 1 26 6 28.5 C12 31 20 29 25 27.5 C28.5 27.5 32 29.5 36 29.5 C34.5 26.5 33.5 22.5 34 19 Z",
  "les-paul": "M35 13 L35 7 C33 3.5 28 3 24 5 C21 6.5 18 6 15 4.5 C8 2 1 6 1 13 L1 19 C1 26 8 30 15 27.5 C18 26.5 21 26.5 23 27.5 C26 28.5 28 27 29 24.5 C30.5 21.5 32.5 19.5 35 19 Z",
  sg: "M34 13 C35 9 37 5 40 2.5 C35 1.5 30 4 26 6.5 C20 5 10 3.5 4 6 C0.5 8.5 0.5 23.5 4 26 C10 28.5 20 27 26 25.5 C30 28 35 30.5 40 29.5 C37 27 35 23 34 19 Z",
  precision: "M33 13 C34 9 36 4.5 38 2 C34 0.5 29 4 25 5 C18 2 9 2 4 5 C0 8 0 13 1.5 16 C0 20 0.5 26 5 28.5 C11 31.5 19 29.5 24 28 C27.5 28 31 30 35 30 C33.5 27 32.5 22.5 33 19 Z",
  jazz: "M33 13 C34 9 36 4.5 38.5 2 C34 0.5 29 4.5 24 5 C18 4 9 1.5 4 4.5 C0 7.5 0 13 1.5 16 C0 19.5 0.5 26.5 5 28.5 C10.5 31 18 28.5 23 27.5 C27 27.5 31 30 35.5 30 C33.5 27 32.5 22.5 33 19 Z",
  stingray: "M34 13 C35 10 37 6.5 36.5 4 C34 2.5 29 5 24 4.5 C16 1.5 6 2 2.5 7 C-0.5 11.5 -0.5 20.5 2.5 25 C6 30 16 30.5 23 28.5 C27 27.5 31 28 33 26 C34 24 33.5 21 34 19 Z",
};

/** Headstocks, drawn from x = 0 at the nut. */
const HEAD: Record<HeadstockShape, string> = {
  "fender-small": "M0 13.5 C3 12 6 9.5 10 9 C13 8.8 15 10 15 12 C15 14 13 15 11 16 C9 17.5 5 18.5 0 18.5 Z",
  "fender-large": "M0 13.5 C3 11.5 7 8 11 8 C14.5 8 16 10 15.5 12.5 C15 15 12 16 10 17 C8 18 4 18.8 0 18.5 Z",
  "fender-bass": "M0 13 C4 11.5 8 8.5 13 8 C17 7.8 18.5 10 18 12.5 C17.5 15 14 16 11 17 C8 18 4 19 0 19 Z",
  "musicman-3-1": "M0 13 C4 11 9 9 13 9 C16.5 9 18 11 17.5 13.5 C17 16.5 14 18 10 19.5 C6 21 3 20 0 19 Z",
  "gibson-open-book": "M0 13.5 L2 11.5 L13 10.5 C14.5 10.5 14 12.5 15 13 C15.6 13.5 15.6 18.5 15 19 C14 19.5 14.5 21.5 13 21.5 L2 20.5 L0 18.5 Z",
  "epiphone-clipped-ear": "M0 13.5 L2 11.5 L12.5 10.5 L14 12 L14 20 L12.5 21.5 L2 20.5 L0 18.5 Z",
};

/** Neck length from the body to the nut, per family; basses are longer scale. */
const NECK = { guitar: 30, bass: 40 } as const;
const NECK_JOIN = 32;

export function Silhouette({ spec, className }: { spec: InstrumentSpec; className?: string }) {
  const family = BODY_SHAPES[spec.body.shape].family;
  const nut = NECK_JOIN + NECK[family];
  const width = nut + 20;
  return (
    <svg viewBox={`0 0 ${width} 32`} aria-hidden="true" className={className ? `tj-silhouette ${className}` : "tj-silhouette"}>
      <path d={BODY[spec.body.shape]} />
      <rect x={NECK_JOIN} y={family === "bass" ? 13.6 : 14} width={NECK[family] + 0.5} height={family === "bass" ? 4.8 : 4} />
      <path d={HEAD[spec.headstock]} transform={`translate(${nut} 0)`} />
    </svg>
  );
}
