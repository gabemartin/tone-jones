import type { Row } from "../../../shared/garageband-guitar";
import type { KnobStyle } from "./KnobDial";
import { KnobRow } from "./KnobRow";

/** Rows in order, bucketed by their group heading (first appearance wins the order). */
function groupRows(rows: Row[]): [string, Row[]][] {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = r.group ?? "";
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups];
}

/** Settings grouped under small section headings, each group rendered by the shared KnobRow. */
export function SettingsList({ rows, knobStyle, showWhy }: { rows: Row[]; knobStyle: KnobStyle; showWhy: boolean }) {
  const dialSlot = rows.some((r) => r.knob);
  return (
    <div className="tj-settings">
      {groupRows(rows).map(([group, items]) => (
        <section key={group}>
          {group && <h4 className="tj-settings-head">{group}</h4>}
          <KnobRow rows={items} knobStyle={knobStyle} showWhy={showWhy} stacked dialSlot={dialSlot} />
        </section>
      ))}
    </div>
  );
}
