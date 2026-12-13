import { formatKnob, type Knob } from "../../../shared/knob";
import type { Band, Row } from "../../../shared/garageband-guitar";
import { KnobDial, type KnobStyle } from "./KnobDial";
import { PixelIcon } from "./PixelIcon";

/** Per-band values (graphic EQ) as a compact grid. */
export function Bands({ bands }: { bands: Band[] }) {
  return (
    <ul className="tj-bands">
      {bands.map((b) => (
        <li key={b.label}>
          <span>{b.label}</span>
          <b>{b.value}</b>
        </li>
      ))}
    </ul>
  );
}

/** Primary text + optional equivalent, all derived from the data. */
export function Value({ knob, value }: { knob?: Knob; value?: string }) {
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

/**
 * A list of settings, one knob or value per row. The one renderer for settings everywhere.
 * layout: "wrap" (default) flows rows side by side; "stack" puts one per line;
 * "grid" lays short text-only settings out in even columns.
 */
export type KnobLayout = "wrap" | "stack" | "grid";

export function KnobRow({ rows, knobStyle, showWhy, layout = "wrap" }: { rows: Row[]; knobStyle: KnobStyle; showWhy: boolean; layout?: KnobLayout }) {
  return (
    <ul className={layout === "wrap" ? "tj-knobs" : `tj-knobs tj-knobs-${layout}`}>
      {rows.map((r) => (
        <li key={r.parameter} title={showWhy ? undefined : r.why}>
          {r.knob && <KnobDial knob={r.knob} style={knobStyle} />}
          <div className="tj-knob-text">
            <div className="tj-knob-name">{r.parameter}<SourceTag n={r.source} /></div>
            <Value knob={r.knob} value={r.value} />
            {r.bands && <Bands bands={r.bands} />}
            {r.detail && <div className="tj-knob-detail">{r.detail}</div>}
            {showWhy && r.why && <div className="tj-knob-why">{r.why}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}
