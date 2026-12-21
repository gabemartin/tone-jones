import type { Row } from "../../../shared/garageband-guitar";
import type { KnobStyle } from "./KnobDial";
import { Bands, groupRows, KnobRow, SettingsTable, SourceTag, useTableView, Value } from "./KnobRow";

/**
 * Settings under section headings. Switches and selections sit in an even grid at the top
 * of each section, knobs follow one per line; both drawn by the shared KnobRow.
 * In table view, the same sections as one SettingsTable.
 */
export function SettingsList({ rows, knobStyle, showWhy }: { rows: Row[]; knobStyle: KnobStyle; showWhy: boolean }) {
  const table = useTableView();
  if (table) return <SettingsTable rows={rows} showWhy={showWhy} />;
  return (
    <div className="tj-settings">
      {groupRows(rows).map(({ name, lead, rows: body }) => {
        const switches = body.filter((r) => !r.knob);
        const knobs = body.filter((r) => r.knob);
        return (
          <section key={name} className="tj-settings-group">
            {name && (
              <div className="tj-settings-head" title={showWhy ? undefined : lead?.why}>
                <h4>
                  {name}
                  <SourceTag n={lead?.source} />
                </h4>
                {lead && <Value knob={lead.knob} value={lead.value} />}
              </div>
            )}
            {lead?.bands && <Bands bands={lead.bands} />}
            {showWhy && lead?.why && <p className="tj-knob-why">{lead.why}</p>}
            {switches.length > 0 && <KnobRow rows={switches} knobStyle={knobStyle} showWhy={showWhy} layout="grid" />}
            {knobs.length > 0 && <KnobRow rows={knobs} knobStyle={knobStyle} showWhy={showWhy} layout="stack" />}
          </section>
        );
      })}
    </div>
  );
}
