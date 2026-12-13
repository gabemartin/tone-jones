import type { BassSettings } from "../../../shared/types";
import { layoutForControls } from "../../../shared/basses";
import { GBKnob, Reading, tenLabel } from "./GarageBandAmp";
import { KnobDial, type KnobStyle } from "./KnobDial";

/**
 * The chosen bass's control plate: one chrome knob per control and the pickup selector, in the
 * order they sit on the bass. Controls the bass has but the result left out are dimmed.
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

/** The bass name, plus the pickup layout when the name alone doesn't say it (e.g. "Precision Bass · P/J"). */
export function plateTitle(settings: BassSettings) {
  const layout = layoutForControls(settings.bass, settings.controls.map((c) => c.control));
  return layout && !norm(settings.bass).includes(norm(layout.label)) ? `${settings.bass} · ${layout.label}` : settings.bass;
}

/** Short tab name for the user's bass ("P-Bass (flats)"); falls back to the full title. */
export function tabTitle(settings: BassSettings) {
  return layoutForControls(settings.bass, settings.controls.map((c) => c.control))?.short ?? plateTitle(settings);
}

export function BassPlate({ settings, showWhy, knobStyle = "range" }: { settings: BassSettings; showWhy: boolean; knobStyle?: KnobStyle }) {
  const layout = layoutForControls(settings.bass, settings.controls.map((c) => c.control));
  const title = plateTitle(settings);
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
