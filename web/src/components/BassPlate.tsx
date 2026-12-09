import type { BassSettings } from "../../../shared/types";
import { layoutForControls } from "../../../shared/basses";
import { GBKnob, Reading, tenLabel } from "./GarageBandAmp";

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

export function BassPlate({ settings, showWhy, best }: { settings: BassSettings; showWhy: boolean; best?: boolean }) {
  const layout = layoutForControls(settings.bass, settings.controls.map((c) => c.control));
  const title = plateTitle(settings);
  const given = new Map(settings.controls.map((c) => [norm(c.control), c]));
  // Layout order first (so every control on the bass appears), then anything extra the model named.
  const rows = [
    ...(layout?.controls ?? []).map((lc) => ({ lc, c: given.get(norm(lc.name)), name: lc.name })),
    ...settings.controls.filter((c) => !layout?.controls.some((lc) => norm(lc.name) === norm(c.control))).map((c) => ({ lc: undefined, c, name: c.control })),
  ];

  return (
    <div className="overflow-x-auto">
      <div
        className="inline-flex min-w-full flex-col gap-3 rounded-[28px] border border-black/40 px-8 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_2px_6px_rgba(0,0,0,.25)]"
        style={{ background: "repeating-linear-gradient(90deg,rgba(255,255,255,.08) 0 1px,transparent 1px 3px),linear-gradient(#e4e6e9,#a9adb2)" }}
      >
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[#1f2226]">{title}</span>
          {best && <span className="rounded-full bg-[#0f2236] px-2 py-0.5 text-[11px] font-semibold text-[#bfe9ff]">Best match</span>}
          {settings.fit && <span className="text-[13px] text-[#3b3f45]">{settings.fit}</span>}
        </div>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          {rows.map(({ lc, c, name }) => (
            <div key={name} className="flex flex-col items-center gap-1" title={c?.why}>
              {lc?.kind === "selector" || c?.position ? (
                <Selector labels={lc?.labels ?? Array.from({ length: Math.max(3, c?.position ?? 0) }, (_, i) => `${i + 1}`)} value={c?.position} />
              ) : c?.knob || lc?.kind === "knob" ? (
                <GBKnob knob={c?.knob} tick="#6d7178" />
              ) : null}
              <span className="text-[12px] text-[#2b2e33]">{name}</span>
              <Reading value={c?.position ? lc?.labels?.[c.position - 1] ?? `pos ${c.position}` : c?.knob ? tenLabel(c.knob) : c?.value ?? "—"} src={c?.source} />
            </div>
          ))}
        </div>
        {showWhy && settings.controls.some((c) => c.why) && (
          <dl className="grid gap-x-6 gap-y-1 border-t border-black/15 pt-2 text-[13px] md:grid-cols-2">
            {rows.filter(({ c }) => c?.why).map(({ c, name }) => (
              <div key={name} className="flex gap-2">
                <dt className="w-28 shrink-0 font-medium text-[#0b2a4a]">{name}</dt>
                <dd className="text-[#2b2e33]">{c!.why}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
