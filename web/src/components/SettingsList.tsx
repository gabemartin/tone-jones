import { formatKnob } from "../../../shared/knob";
import type { Row } from "../../../shared/garageband-guitar";
import { PixelIcon } from "./PixelIcon";

/** Rows in order, bucketed by their group heading (first appearance wins the order). */
function groupRows(rows: Row[]): [string, Row[]][] {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = r.group ?? "";
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups];
}

/** Small check for a documented setting; inferred settings stay unmarked (see the legend). */
function Mark({ n }: { n?: number }) {
  return n ? (
    <span className="tj-set-doc" title={`Documented: source [${n}]`}>
      <PixelIcon name="check" />[{n}]
    </span>
  ) : null;
}

/**
 * Compact, scannable settings: grouped sections, one aligned row per control
 * (label left, value right). For narrow screens and quick reading.
 */
export function SettingsList({ rows, showWhy }: { rows: Row[]; showWhy: boolean }) {
  const anyDocumented = rows.some((r) => r.source);
  return (
    <div className="tj-settings">
      <p className="tj-settings-legend">
        {anyDocumented && (
          <>
            <Mark n={1} /> documented by that source ·{" "}
          </>
        )}
        unmarked: inferred, adjust by ear
      </p>
      {groupRows(rows).map(([group, items]) => (
        <section key={group} className="tj-settings-group">
          {group && <h4 className="tj-settings-head">{group}</h4>}
          <dl>
            {items.map((r) => {
              const f = r.knob ? formatKnob(r.knob) : { primary: r.value ?? "", secondary: "" };
              return (
                <div key={r.parameter} className="tj-set-row" title={r.why}>
                  <dt>
                    {r.parameter}
                    <Mark n={r.source} />
                  </dt>
                  <dd>
                    <span className="tj-set-value">{f.primary}</span>
                    {f.secondary && <span className="tj-set-alt">{f.secondary}</span>}
                  </dd>
                  {r.bands && (
                    <ul className="tj-set-bands">
                      {r.bands.map((b) => (
                        <li key={b.label}>
                          <span>{b.label}</span>
                          <b>{b.value}</b>
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.detail && <p className="tj-set-note">{r.detail}</p>}
                  {showWhy && r.why && <p className="tj-set-note">{r.why}</p>}
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
