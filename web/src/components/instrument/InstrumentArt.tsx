import { useId } from "react";
import { cn } from "cn";
import { finishOf, lookLabel, PICKUP_TYPES, type InstrumentSpec } from "../../../../shared/instrument-spec";
import { layoutFor } from "../../../../shared/instruments";
import { specForLayout } from "../../../../shared/my-instruments";
import { BODIES, PICKGUARDS } from "./geometry";
import { BRIDGES, Body, ControlPlate, Defs, FAMILY_DIMS, Guard, Knob, Neck, Pickup, Selector, Strings, stringYs } from "./pieces";
import { knobT, pickupOn, selectorShift, type Settings } from "./settings";

/**
 * Any bass or guitar, drawn from its spec (shared/my-instruments.ts): the whole body as the audience
 * sees it, neck running off to the right. Pickups the tone leaves off are dimmed, knobs point at
 * the tone's settings and the selector is thrown to its position.
 *
 * geometry.ts lays parts out with the neck toward -x, so the drawing is mirrored into place. Knobs
 * are drawn outside the mirror so their pointers still turn clockwise.
 */

/** The frame, in inches: wide enough for the biggest bass body plus some neck. */
const VIEW_W = 24;
const VIEW_H = 15;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function InstrumentDrawing({ spec, settings, className }: { spec: InstrumentSpec; settings?: Settings; className?: string }) {
  const id = useId().replace(/:/g, "");
  const geo = BODIES[spec.body.shape];
  const tail = Math.max(...geo.outline.map((p) => p[0]));
  const left = -(tail + 0.8);

  const layoutControls = layoutFor(spec.layout, spec.family)?.controls ?? [];
  const knobs = layoutControls.filter((c) => c.kind === "knob");
  const perRow = Math.ceil(knobs.length / geo.knobRows.length);
  const knobAt = (i: number) => {
    const row = geo.knobRows[Math.floor(i / perRow)];
    const j = i % perRow;
    const a = (row.angle * Math.PI) / 180;
    return [row.at[0] + Math.cos(a) * row.gap * j, row.at[1] + Math.sin(a) * row.gap * j] as const;
  };
  const knobR = FAMILY_DIMS[spec.family].knob;
  const plateRow = geo.knobRows[0];

  return (
    <svg viewBox={`${left} ${-VIEW_H / 2} ${VIEW_W} ${VIEW_H}`} role="img" aria-label={`${spec.layout}, ${lookLabel(spec)}`} className={cn("block h-auto w-full", className)}>
      <Defs id={id} />
      <rect x={left} y={-VIEW_H / 2} width={VIEW_W} height={VIEW_H} fill={`url(#${id}-stage)`} />
      <g transform="scale(-1 1)">
      <Body id={id} spec={spec} geo={geo} finish={finishOf(spec.body.finish)} />
      {spec.pickguard && <Guard id={id} outline={PICKGUARDS[spec.pickguard.shape]} material={spec.pickguard.material} />}
      {geo.plate && knobs.length > 0 && (
        <ControlPlate id={id} angle={plateRow.angle} r={knobR * 1.45} points={[...knobs.map((_, i) => knobAt(i)), ...(geo.selector ? [geo.selector.at] : [])]} />
      )}
      <Neck id={id} spec={spec} />
      <g filter={`url(#${id}-shadow)`}>{BRIDGES[spec.bridge].draw(id, stringYs(spec, geo, 0))}</g>
      {spec.pickups.map((p) => {
        const x = geo.slots[p.position] ?? 0;
        return (
          <g key={p.position} transform={`translate(${x} 0)`}>
            <Pickup id={id} p={p} ys={stringYs(spec, geo, x)} on={pickupOn(spec, p, settings)} />
          </g>
        );
      })}
      <Strings spec={spec} geo={geo} />
      {geo.selector && layoutControls.some((c) => c.kind === "selector") && <Selector {...geo.selector} shift={selectorShift(spec, settings)} />}
      </g>
      {knobs.map((k, i) => {
        const [x, y] = knobAt(i);
        return <Knob key={k.name} id={id} at={[-x, y]} t={knobT(settings, k.name)} style={spec.knobs} r={knobR} />;
      })}
    </svg>
  );
}

/** The drawing with its pickup-config badge and a caption of finish and pickups on/off. */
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
