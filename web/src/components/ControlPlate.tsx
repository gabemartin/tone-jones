import type { FamilyId, InstrumentView } from "../../../shared/parts";
import { layoutForControls } from "../../../shared/instruments";
import { GBKnob, Reading, tenLabel } from "./GarageBandAmp";
import { KnobDial, type KnobStyle } from "./KnobDial";

/**
 * An instrument's control plate (any bass or guitar in shared/instruments.ts): one chrome knob per
 * control and the pickup selector, in the order they sit on the instrument. Controls the instrument
 * has but the result left out are dimmed.
 */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

function Selector({ labels, value }: { labels: string[]; value?: number }) {
  return (
    <div className={`flex h-[62px] items-center ${value ? "" : "opacity-45"}`}>
      <div className="flex items-center gap-[3px] rounded-full bg-[#111] p-1 shadow-[inset_0_1px_3px_rgba(0,0,0,.9)]">
        {labels.map((l, i) => (
          <div
            key={l}
            className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
              value === i + 1 ? "bg-gradient-to-b from-[#fafafa] to-[#9b9b9b] text-black shadow-[0_0_6px_#8fdcff]" : "text-[#8a8d92]"
            }`}
          >
            {l}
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

export function ControlPlate({ settings, family, showWhy, knobStyle = "range" }: { settings: InstrumentView; family?: FamilyId; showWhy: boolean; knobStyle?: KnobStyle }) {
  const layout = layoutOf(settings, family);
  const title = plateTitle(settings, family);
  const given = new Map(settings.controls.map((c) => [norm(c.control), c]));
  // Layout order first (so every control on the bass appears), then anything extra the model named.
  const rows = [
    ...(layout?.controls ?? []).map((lc) => ({ lc, c: given.get(norm(lc.name)), name: lc.name })),
    ...settings.controls.filter((c) => !layout?.controls.some((lc) => norm(lc.name) === norm(c.control))).map((c) => ({ lc: undefined, c, name: c.control })),
  ];

  return (
    <div className="tj-plate">
      <span className="tj-plate-title">{title}</span>
      {settings.fit && <p className="tj-note">{settings.fit}</p>}
      <div className="tj-plate-controls">
        {rows.map(({ lc, c, name }) => (
          <div key={name} className="tj-plate-control" title={c?.why}>
            {lc?.kind === "selector" || c?.position ? (
              <Selector labels={lc?.labels ?? Array.from({ length: Math.max(3, c?.position ?? 0) }, (_, i) => `${i + 1}`)} value={c?.position} />
            ) : c?.knob ? (
              <KnobDial knob={c.knob} style={knobStyle} />
            ) : lc?.kind === "knob" ? (
              <GBKnob tick="currentColor" />
            ) : null}
            <span className="tj-knob-name">{name}</span>
            <Reading value={c?.position ? lc?.labels?.[c.position - 1] ?? `pos ${c.position}` : c?.knob ? tenLabel(c.knob) : c?.value ?? "—"} src={c?.source} />
          </div>
        ))}
      </div>
      {showWhy && settings.controls.some((c) => c.why) && (
        <dl className="tj-plate-why">
          {rows.filter(({ c }) => c?.why).map(({ c, name }) => (
            <div key={name}>
              <dt className="tj-knob-name">{name}</dt>
              <dd>{c!.why}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
