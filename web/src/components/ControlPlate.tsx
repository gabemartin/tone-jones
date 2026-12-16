import { cn } from "cn";
import type { FamilyId, InstrumentView } from "../../../shared/parts";
import { layoutForControls, type InstrumentControl } from "../../../shared/instruments";
import type { ControlSetting } from "../../../shared/types";
import { GBKnob, Reading, tenLabel } from "./GarageBandAmp";
import { KnobDial, type KnobStyle } from "./KnobDial";

/**
 * An instrument's controls (any bass or guitar in shared/instruments.ts): one knob per control and
 * the pickup selector, in the order they sit on the instrument, each with its setting. Controls the
 * instrument has but the result left out are dimmed.
 */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** "Bridge + mid" → "B+M": initials for a narrow plate. The reading under the selector spells it out. */
const initials = (label: string) => label.split(/\s*\+\s*/).map((w) => w.trim().charAt(0).toUpperCase()).join("+");

/** More positions than this get initials on a narrow plate (a 5-way blade), so the pills stay on one line. */
const FULL_LABELS_MAX = 3;

function Selector({ labels, value }: { labels: string[]; value?: number }) {
  const compact = labels.length > FULL_LABELS_MAX;
  return (
    <div className={`flex h-[62px] items-center ${value ? "" : "opacity-45"}`}>
      <div className="flex items-center gap-[3px] rounded-full bg-[#111] p-1 shadow-[inset_0_1px_3px_rgba(0,0,0,.9)]">
        {labels.map((l, i) => (
          <div
            key={l}
            title={compact ? l : undefined}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-semibold ${
              value === i + 1 ? "bg-gradient-to-b from-[#fafafa] to-[#9b9b9b] text-black shadow-[0_0_6px_#8fdcff]" : "text-[#8a8d92]"
            }`}
          >
            {compact ? (
              <>
                <span className="@[30rem]:hidden">{initials(l)}</span>
                <span className="hidden @[30rem]:inline">{l}</span>
              </>
            ) : (
              l
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const layoutOf = (settings: InstrumentView, family?: FamilyId) => layoutForControls(settings.name, settings.controls.map((c) => c.control), family);

/** The instrument name, plus the pickup layout when the name alone doesn't say it (e.g. "Precision Bass · P/J"). */
export function plateTitle(settings: InstrumentView, family?: FamilyId) {
  const layout = layoutOf(settings, family);
  return layout && !norm(settings.name).includes(norm(layout.label)) ? `${settings.name} · ${layout.label}` : settings.name;
}

/** Short tab name for the user's instrument ("P-Bass (flats)", "Tele"); falls back to the full title. */
export function tabTitle(settings: InstrumentView, family?: FamilyId) {
  return layoutOf(settings, family)?.short ?? plateTitle(settings, family);
}

type PlateRow = { name: string; lc?: InstrumentControl; c?: ControlSetting };

/** Layout order first (so every control on the instrument appears), then anything extra the model named. */
function plateRows(settings: InstrumentView, family?: FamilyId): PlateRow[] {
  const layout = layoutOf(settings, family);
  const given = new Map(settings.controls.map((c) => [norm(c.control), c]));
  return [
    ...(layout?.controls ?? []).map((lc) => ({ lc, c: given.get(norm(lc.name)), name: lc.name })),
    ...settings.controls.filter((c) => !layout?.controls.some((lc) => norm(lc.name) === norm(c.control))).map((c) => ({ c, name: c.control })),
  ];
}

const isSelector = ({ lc, c }: PlateRow) => lc?.kind === "selector" || !!c?.position;

function PlateControl({ row: { lc, c, name }, knobStyle }: { row: PlateRow; knobStyle: KnobStyle }) {
  return (
    <div className="tj-plate-control" title={c?.why}>
      {isSelector({ lc, c, name }) ? (
        <Selector labels={lc?.labels ?? Array.from({ length: Math.max(3, c?.position ?? 0) }, (_, i) => `${i + 1}`)} value={c?.position} />
      ) : c?.knob ? (
        <KnobDial knob={c.knob} style={knobStyle} />
      ) : lc?.kind === "knob" ? (
        <GBKnob tick="currentColor" />
      ) : null}
      <span className="tj-knob-name">{name}</span>
      <Reading value={c?.position ? lc?.labels?.[c.position - 1] ?? `pos ${c.position}` : c?.knob ? tenLabel(c.knob) : c?.value ?? "—"} src={c?.source} />
    </div>
  );
}

/**
 * Every control with its setting. `knobRows` lays the knobs out in that many rows, as they sit on
 * the instrument (a Les Paul's 2 x 2); the selector goes beside them.
 */
export function PlateControls({ settings, family, knobStyle = "range", knobRows = 1, className, plate }: { settings: InstrumentView; family?: FamilyId; knobStyle?: KnobStyle; knobRows?: number; className?: string; plate?: "chrome" | "panel" }) {
  const rows = plateRows(settings, family);
  const knobs = rows.filter((r) => !isSelector(r));
  const selectors = rows.filter(isSelector);
  const cols = Math.ceil(knobs.length / Math.max(1, knobRows));
  return (
    <div className={cn("@container", className)} data-plate={plate}>
      <div className="tj-plate-knobs" style={{ gridTemplateColumns: `repeat(${cols}, auto)` }}>
        {knobs.map((row) => <PlateControl key={row.name} row={row} knobStyle={knobStyle} />)}
      </div>
      {selectors.map((row) => <PlateControl key={row.name} row={row} knobStyle={knobStyle} />)}
    </div>
  );
}

/** Why each control is set the way it is. Draws nothing when no control says. */
export function PlateWhy({ settings, family }: { settings: InstrumentView; family?: FamilyId }) {
  const rows = plateRows(settings, family).filter(({ c }) => c?.why);
  if (!rows.length) return null;
  return (
    <dl className="tj-plate-why">
      {rows.map(({ c, name }) => (
        <div key={name}>
          <dt className="tj-knob-name">{name}</dt>
          <dd>{c!.why}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The plate on its own, for an instrument with no drawing (no spec in shared/my-instruments.ts). */
export function ControlPlate({ settings, family, showWhy, knobStyle = "range" }: { settings: InstrumentView; family?: FamilyId; showWhy: boolean; knobStyle?: KnobStyle }) {
  return (
    <div className="tj-plate">
      <span className="tj-plate-title">{plateTitle(settings, family)}</span>
      {settings.fit && <p className="tj-note">{settings.fit}</p>}
      <PlateControls settings={settings} family={family} knobStyle={knobStyle} className="tj-plate-controls" />
      {showWhy && <PlateWhy settings={settings} family={family} />}
    </div>
  );
}
