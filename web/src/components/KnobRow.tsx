import { createContext, useContext } from "react";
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
export function Value({ knob, value, href }: { knob?: Knob; value?: string; href?: string }) {
  const f = knob ? formatKnob(knob) : { primary: value ?? "", secondary: "" };
  return (
    <div className="tj-value">
      {href ? (
        <a className="tj-value-main" href={href} target="_blank" rel="noreferrer">{f.primary}</a>
      ) : (
        <span className="tj-value-main">{f.primary}</span>
      )}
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

/** True when the tone sheet shows every setting as a plain table instead of knobs. Set by ToneCard from prefs. */
export const TableViewContext = createContext(false);
export const useTableView = () => useContext(TableViewContext);

export interface RowGroup { name: string; lead?: Row; rows: Row[] }

/**
 * Rows bucketed by heading (Row.group), in order. A row named like its group (e.g. "Compressor: On")
 * becomes the group's lead and is shown in the heading instead of repeating the name.
 */
export function groupRows(rows: Row[]): RowGroup[] {
  const groups = new Map<string, RowGroup>();
  for (const r of rows) {
    const name = r.group ?? "";
    const g = groups.get(name) ?? { name, rows: [] };
    if (!g.lead && name && r.parameter.toLowerCase() === name.toLowerCase()) g.lead = r;
    else g.rows.push(r);
    groups.set(name, g);
  }
  return [...groups.values()];
}

/** Everything under a setting's value: bands, detail and (when shown) why. Shared by the knob and table views. */
function RowExtras({ row, showWhy }: { row: Row; showWhy: boolean }) {
  return (
    <>
      {row.bands && <Bands bands={row.bands} />}
      {row.detail && <div className="tj-knob-detail">{row.detail}</div>}
      {showWhy && row.why && <div className="tj-knob-why">{row.why}</div>}
    </>
  );
}

/** Settings as a two-column table (setting, value), one section per Row.group. The "Table" view of KnobRow and SettingsList. */
export function SettingsTable({ rows, showWhy }: { rows: Row[]; showWhy: boolean }) {
  return (
    <table className="tj-table">
      {groupRows(rows).map(({ name, lead, rows: body }) => (
        <tbody key={name}>
          {name && (
            <tr className="tj-table-group" title={showWhy ? undefined : lead?.why}>
              <th scope="rowgroup" colSpan={lead ? 1 : 2}>
                {name}
                <SourceTag n={lead?.source} />
              </th>
              {lead && (
                <td>
                  <Value knob={lead.knob} value={lead.value} href={lead.href} />
                  <RowExtras row={lead} showWhy={showWhy} />
                </td>
              )}
            </tr>
          )}
          {body.map((r) => (
            <tr key={r.parameter} title={showWhy ? undefined : r.why}>
              <th scope="row">
                <span className="tj-knob-name">{r.parameter}</span>
                <SourceTag n={r.source} />
              </th>
              <td>
                <Value knob={r.knob} value={r.value} href={r.href} />
                <RowExtras row={r} showWhy={showWhy} />
              </td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

export function KnobRow({ rows, knobStyle, showWhy, layout = "wrap" }: { rows: Row[]; knobStyle: KnobStyle; showWhy: boolean; layout?: KnobLayout }) {
  if (useTableView()) return <SettingsTable rows={rows} showWhy={showWhy} />;
  return (
    <ul className={layout === "wrap" ? "tj-knobs" : `tj-knobs tj-knobs-${layout}`}>
      {rows.map((r) => (
        <li key={r.parameter} title={showWhy ? undefined : r.why}>
          {r.knob && <KnobDial knob={r.knob} style={knobStyle} />}
          <div className="tj-knob-text">
            <div className="tj-knob-name">{r.parameter}<SourceTag n={r.source} /></div>
            <Value knob={r.knob} value={r.value} href={r.href} />
            <RowExtras row={r} showWhy={showWhy} />
          </div>
        </li>
      ))}
    </ul>
  );
}
