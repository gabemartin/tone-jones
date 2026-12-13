import { formatKnob, type Knob } from "../../../shared/knob";
import type { Band, Row } from "../../../shared/garageband-guitar";
import { KnobDial, type KnobStyle } from "./KnobDial";
import { PixelIcon } from "./PixelIcon";

const bandsText = (bands: Band[]) => bands.map((b) => `${b.label} ${b.value}`).join(" · ");

/** Primary text + optional equivalent, all derived from the data. */
function Value({ knob, value }: { knob?: Knob; value?: string }) {
  const f = knob ? formatKnob(knob) : { primary: value ?? "", secondary: "" };
  return (
    <div className="tj-value">
      <span className="tj-value-main">{f.primary}</span>
      {f.secondary && <span className="tj-value-alt">{f.secondary}</span>}
      {knob && value && <span className="tj-value-alt">· {value}</span>}
    </div>
  );
}

/** Small green check on a setting a cited source states. No check means inferred: a starting point, adjust by ear. */
export function SourceTag({ n }: { n?: number }) {
  return n ? (
    <span title={`Documented: source [${n}]`} aria-label={`Documented, source ${n}`} className="tj-documented">
      <PixelIcon name="check" />
    </span>
  ) : null;
}

/** A list of settings, one knob or value per row. The fallback view for any control. */
export function KnobRow({ rows, knobStyle, showWhy }: { rows: Row[]; knobStyle: KnobStyle; showWhy: boolean }) {
  return (
    <ul className="tj-knobs">
      {rows.map((r) => (
        <li key={r.parameter}>
          {r.knob && <KnobDial knob={r.knob} style={knobStyle} />}
          <div className="tj-knob-text">
            <div className="tj-knob-name">{r.parameter}<SourceTag n={r.source} /></div>
            <Value knob={r.knob} value={r.value} />
            {(r.detail || r.bands) && <div className="tj-knob-detail">{r.detail ?? bandsText(r.bands!)}</div>}
            {showWhy && r.why && <div className="tj-knob-why">{r.why}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}
