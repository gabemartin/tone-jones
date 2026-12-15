import { useId } from "react";
import { cn } from "cn";
import { finishOf, lookLabel, PICKUP_TYPES, type InstrumentSpec, type PickupPosition } from "../../../../shared/instrument-spec";
import { layoutFor } from "../../../../shared/instruments";
import { specForLayout } from "../../../../shared/my-instruments";
import { Bridge, Defs, FinishPanel, FrameOverlay, Guard, Knob, Neck, Pickup, Selector, Strings, Tag } from "./pieces";
import { knobT, pickupOn, selectorState, type Settings } from "./settings";

/**
 * A diagram of any bass or guitar from its spec (shared/my-instruments.ts), not a portrait. Every
 * instrument uses the same frame, so they read the same way: the body's finish fills it, a panel
 * of the guard material sits behind the pickups, strings run from the bridge (left) to the neck
 * (right), pickups sit at fixed neck/middle/bridge slots, and the knobs sit below in the rows the
 * spec gives, each labeled and pointing at the tone's setting, with the selector beside them.
 */

const W = 400;
const H = 240;
/** Center line of the strings. */
const MID = 70;
const BRIDGE_X = 30;
const NECK_X = 318;
const SLOTS: Record<PickupPosition, number> = { neck: 272, middle: 216, bridge: 160 };
const GUARD = { x: 118, y: 16, width: 200, height: 108 };

const FAMILY = {
  guitar: { gap: 11, gauges: [2.2, 1.9, 1.6, 1.35, 1.1, 0.95] },
  bass: { gap: 15, gauges: [2.8, 2.4, 2.0, 1.7] },
} as const;

/** Controls area: first knob x, pitch, radius, label offset; rows' knob y by row count. */
const KNOB = { x0: 52, pitch: 66, r: 13, label: 22 };
const ROW_Y: Record<number, number[]> = { 1: [178], 2: [151, 197] };

/** "Neck volume" → "N VOL", "Tone" → "TONE". */
const abbr = (name: string) =>
  name.toUpperCase().replace(/\bVOLUME\b/, "VOL").replace(/^NECK /, "N ").replace(/^BRIDGE /, "B ").replace(/^MIDDLE /, "M ");

const POSITION_TAG: Record<PickupPosition, string> = { neck: "NECK", middle: "MID", bridge: "BRIDGE" };

export function InstrumentDrawing({ spec, settings, className }: { spec: InstrumentSpec; settings?: Settings; className?: string }) {
  const id = useId().replace(/:/g, "");
  const finish = finishOf(spec.body.finish);
  const fam = FAMILY[spec.family];
  const n = spec.strings.count;
  const ys = Array.from({ length: n }, (_, i) => MID + (i - (n - 1) / 2) * fam.gap);

  const knobNames = (layoutFor(spec.layout, spec.family)?.controls ?? []).filter((c) => c.kind === "knob").map((c) => c.name);
  const rows = spec.controlRows ?? [knobNames];
  const rowY = ROW_Y[rows.length] ?? ROW_Y[1];
  const cols = Math.max(...rows.map((r) => r.length));
  const selector = selectorState(spec, settings);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${spec.layout}, ${lookLabel(spec)}`} className={cn("block h-auto w-full", className)}>
      <Defs id={id} finish={finish} />
      <FinishPanel id={id} finish={finish} />
      {spec.pickguard && <Guard id={id} {...GUARD} material={spec.pickguard.material} />}
      <Neck id={id} x={NECK_X} y0={ys[0] - fam.gap * 0.9} y1={ys[n - 1] + fam.gap * 0.9} fretboard={spec.neck.fretboard} />
      <Bridge id={id} x={BRIDGE_X} ys={ys} />
      {spec.pickups.map((p) => (
        <Pickup key={p.position} id={id} x={SLOTS[p.position]} ys={ys} p={p} on={pickupOn(spec, p, settings)} />
      ))}
      <Strings x0={BRIDGE_X + 14} x1={W} ys={ys} gauges={fam.gauges} wound={spec.strings.wound} />
      {spec.pickups.map((p) => (
        <Tag key={p.position} x={SLOTS[p.position]} y={GUARD.y + GUARD.height + 12} text={POSITION_TAG[p.position]} dim={!pickupOn(spec, p, settings)} />
      ))}
      {rows.map((row, r) =>
        row.map((name, c) => {
          const x = KNOB.x0 + c * KNOB.pitch;
          return (
            <g key={name}>
              <Knob id={id} x={x} y={rowY[r]} t={knobT(settings, name)} style={spec.knobs} r={KNOB.r} />
              <Tag x={x} y={rowY[r] + KNOB.label} text={abbr(name)} />
            </g>
          );
        }),
      )}
      {selector && <Selector x={KNOB.x0 + cols * KNOB.pitch - 22} y={(rowY[0] + rowY[rowY.length - 1]) / 2} labels={selector.labels} value={selector.value} />}
      <FrameOverlay id={id} />
    </svg>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The diagram with its pickup-config badge and a caption of finish and pickups on/off. */
export function InstrumentArt({ layout, settings, className }: { layout?: string; settings?: Settings; className?: string }) {
  const spec = specForLayout(layout);
  if (!spec) return null;
  const config = spec.pickups.map((p) => PICKUP_TYPES[p.type].short).join("");
  return (
    <figure className={cn("flex flex-col gap-2", className)}>
      <div className="relative overflow-hidden rounded-lg ring-1 ring-black/40">
        <InstrumentDrawing spec={spec} settings={settings} />
        <span className="absolute top-2 left-2 rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm">{config}</span>
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">{lookLabel(spec)}</span>
        {spec.pickups.map((p) => {
          const on = pickupOn(spec, p, settings);
          return (
            <span key={p.position} className="inline-flex items-center gap-1">
              <span className={cn("size-1.5 rounded-full", on ? "bg-[#3fcf7a] shadow-[0_0_4px_#3fcf7a]" : "ring-1 ring-muted-foreground")} />
              {capital(p.position)} {PICKUP_TYPES[p.type].label} {on ? "on" : "off"}
            </span>
          );
        })}
      </figcaption>
    </figure>
  );
}
