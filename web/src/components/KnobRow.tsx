import { formatKnob, type Knob } from "../../../shared/knob";
import type { Band, Row } from "../../../shared/garageband-guitar";
import { KnobDial, type KnobStyle } from "./KnobDial";
import { PixelIcon } from "./PixelIcon";

/** Per-band values (graphic EQ) as a compact grid. */
function Bands({ bands }: { bands: Band[] }) {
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

/**
 * A list of settings, one knob or value per row. The one renderer for settings everywhere.
 * `stacked`: one row per line (grouped lists). `dialSlot`: text-only rows keep the dial column
 * empty, so every row's text lines up (defaults to: some row here has a knob).
 */
export function KnobRow({ rows, knobStyle, showWhy, stacked, dialSlot }: { rows: Row[]; knobStyle: KnobStyle; showWhy: boolean; stacked?: boolean; dialSlot?: boolean }) {
  const slot = stacked && (dialSlot ?? rows.some((r) => r.knob));
  return (
    <ul className={stacked ? "tj-knobs tj-knobs-stack" : "tj-knobs"}>
      {rows.map((r) => (
        <li key={r.parameter} title={showWhy ? undefined : r.why}>
          {r.knob ? <KnobDial knob={r.knob} style={knobStyle} /> : slot && <span className="tj-knob-slot" aria-hidden />}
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
