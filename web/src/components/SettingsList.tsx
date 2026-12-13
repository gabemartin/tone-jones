import type { Row } from "../../../shared/garageband-guitar";
import type { KnobStyle } from "./KnobDial";
import { Bands, KnobRow, SourceTag, Value } from "./KnobRow";

interface Group { name: string; lead?: Row; switches: Row[]; knobs: Row[] }

/**
 * Rows bucketed by heading, in order. A row named like its group (e.g. "Compressor: On")
 * becomes the group's lead and is shown in the heading instead of repeating the name.
 */
function groupRows(rows: Row[]): Group[] {
  const groups = new Map<string, Group>();
  for (const r of rows) {
    const name = r.group ?? "";
    const g = groups.get(name) ?? { name, switches: [], knobs: [] };
    if (!g.lead && name && r.parameter.toLowerCase() === name.toLowerCase()) g.lead = r;
    else (r.knob ? g.knobs : g.switches).push(r);
    groups.set(name, g);
  }
  return [...groups.values()];
}

/**
 * Settings under section headings. Switches and selections sit in an even grid at the top
 * of each section, knobs follow one per line; both drawn by the shared KnobRow.
 */
export function SettingsList({ rows, knobStyle, showWhy }: { rows: Row[]; knobStyle: KnobStyle; showWhy: boolean }) {
  return (
    <div className="tj-settings">
      {groupRows(rows).map(({ name, lead, switches, knobs }) => (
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
      ))}
    </div>
  );
}
