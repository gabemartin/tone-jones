import { useState } from "react";
import { knobRange, type Knob } from "../../../shared/knob";
import { KnobGlyph } from "./KnobGlyph";
import { KnobSlider } from "@/components/watermelon/knob-slider";

export type KnobStyle = "range" | "dial";

/** Range arc, or a dial preset to the middle of that range. Drag the dial to try other positions. */
export function KnobDial({ knob, style }: { knob: Knob; style: KnobStyle }) {
  const { t0, t1 } = knobRange(knob);
  const [v, setV] = useState(Math.round(((t0 + t1) / 2) * 10));
  if (style === "range") return <KnobGlyph knob={knob} />;
  return (
    <div className="shrink-0 touch-none">
      <KnobSlider value={v} onChange={setV} min={0} max={10} size={76} sweep={300} />
    </div>
  );
}
