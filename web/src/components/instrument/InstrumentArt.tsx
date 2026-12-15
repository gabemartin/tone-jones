import { useId } from "react";
import { cn } from "cn";
import { BRIDGES, finishOf, lookLabel, PICKUP_TYPES, type InstrumentSpec, type PickupPosition } from "../../../../shared/instrument-spec";
import { layoutFor } from "../../../../shared/instruments";
import { specForLayout } from "../../../../shared/my-instruments";
import { Defs, FAMILY_DIMS, FinishFill, GUARD_FILL, isLightGuard, Knob, Pickup } from "./pieces";
import { knobT, pickupOn, selectedIndex, type Settings } from "./settings";

/**
 * Any bass or guitar as a diagram, not a likeness: a panel in the body's finish, the pickups where
 * they sit along the strings on a panel in the guard's color, and the knobs and selector laid out
 * underneath in the instrument's own order. Every instrument uses the same frame and the same slots,
 * so a new spec draws without new geometry.
 *
 * Bridge on the left, neck to the right, lowest string on top. Pickups the tone leaves off are
 * dimmed, knobs point at the tone's settings and the selector shows its position.
 */

/** The frame, in drawing units. */
const W = 26;
const H = 15;
/** Pickup area, in the guard's color. Pickups keep their real proportions, scaled up by SCALE. */
const ZONE = { x: 1.6, y: 1.5, w: W - 3.2, h: 7.4 };
const SCALE = 1.4;
const BRIDGE_X = ZONE.x + 1.3;
/** Where each pickup position sits across the pickup area (0 = bridge end, 1 = neck end). Same for every instrument. */
const SLOT: Record<PickupPosition, number> = { bridge: 0.3, middle: 0.5, neck: 0.7 };
const slotX = (p: PickupPosition) => ZONE.x + ZONE.w * SLOT[p];
/** Control strip under the pickups. */
const CTRL = { x: 1.6, y: 9.6, w: W - 3.2, h: 4.3 };
const LABEL = "#f3f4f6";

const shortName = (name: string) => name.replace(/volume/i, (m) => (m[0] === "V" ? "Vol" : "vol"));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Tag({ x, y, text, dim }: { x: number; y: number; text: string; dim?: boolean }) {
  const w = text.length * 0.5 + 1;
  return (
    <g opacity={dim ? 0.5 : 1}>
      <rect x={x - w / 2} y={y - 0.6} width={w} height={1.2} rx={0.6} fill="#000" fillOpacity="0.62" />
      <text x={x} y={y + 0.29} textAnchor="middle" fontSize="0.8" fontWeight="600" fill={LABEL}>{text}</text>
    </g>
  );
}

export function InstrumentDrawing({ spec, settings, className }: { spec: InstrumentSpec; settings?: Settings; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const finish = finishOf(spec.body.finish);
  const dims = FAMILY_DIMS[spec.family];
  const n = spec.strings.count;
  const ys = Array.from({ length: n }, (_, i) => -dims.strings + (2 * dims.strings * i) / (n - 1));
  const midY = ZONE.y + (ZONE.h - 1.3) / 2;
  const stringY = (y: number) => midY + y * SCALE;

  const controls = layoutFor(spec.layout, spec.family)?.controls ?? [];
  const knobs = controls.filter((c) => c.kind === "knob");
  const selector = controls.find((c) => c.kind === "selector");
  const rows = Math.min(spec.knobRows ?? 1, knobs.length || 1);
  const perRow = Math.ceil(knobs.length / rows);
  const knobR = rows === 1 ? 0.78 : 0.5;
  const knobGap = rows === 1 ? 4.4 : 6.0;
  const knobAt = (i: number) => {
    const [row, col] = [Math.floor(i / perRow), i % perRow];
    const y = rows === 1 ? CTRL.y + 1.55 : CTRL.y + 1.0 + row * 2.2;
    return [CTRL.x + (rows === 1 ? 2.2 : 1.4) + col * knobGap, y] as const;
  };

  const guard = spec.pickguard?.material;
  const ctrlText = spec.controlPlate ? "#16181b" : LABEL;
  const selAt = selector && selectedIndex(spec, settings);
  // A plate's screws sit at its ends, so its switch starts a little further in.
  const selEnd = CTRL.x + CTRL.w - (spec.controlPlate ? 2.0 : 1.5);
  const sel = selector && { x0: selEnd - 6.0, x1: selEnd, y: CTRL.y + 1.55 };
  const stepX = (i: number) => sel!.x0 + ((sel!.x1 - sel!.x0) * i) / Math.max(1, selector!.labels!.length - 1);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${spec.layout}, ${lookLabel(spec)}`} className={cn("block h-auto w-full", className)} fontFamily="ui-sans-serif, system-ui, sans-serif">
      <Defs id={id} />
      <defs>
        <FinishFill id={id} finish={finish} />
        <clipPath id={`${id}-panel`}><rect x={0.5} y={0.5} width={W - 1} height={H - 1} rx={1.4} /></clipPath>
        <clipPath id={`${id}-zone`}><rect {...{ x: ZONE.x, y: ZONE.y, width: ZONE.w, height: ZONE.h }} rx={0.9} /></clipPath>
        <linearGradient id={`${id}-fade`} x1="0" x2="1">
          <stop offset="0.85" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-plate`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f6f8" />
          <stop offset="0.5" stopColor="#c4cad0" />
          <stop offset="1" stopColor="#9aa1a8" />
        </linearGradient>
        <mask id={`${id}-fademask`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><rect x={0} y={0} width={W - 1.6} height={H} fill={`url(#${id}-fade)`} /></mask>
      </defs>

      {/* Body: the finish, with flake on metallics and flame on figured tops. */}
      <rect width={W} height={H} fill={`url(#${id}-stage)`} />
      <g clipPath={`url(#${id}-panel)`}>
        <rect x={0} y={0} width={W} height={H} fill={`url(#${id}-finish)`} />
        {finish.kind === "burst" && finish.top === "flame" && <rect x={0} y={0} width={W} height={H} filter={`url(#${id}-flame)`} />}
        {finish.kind === "solid" && finish.metallic && <rect x={0} y={0} width={W} height={H} filter={`url(#${id}-flake)`} opacity="0.2" />}
        <rect x={0} y={0} width={W} height={H} fill={`url(#${id}-coat)`} />
      </g>
      <rect x={0.5} y={0.5} width={W - 1} height={H - 1} rx={1.4} fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="0.06" />

      {/* Guard: the pickup area in the guard's material. */}
      {guard && (
        <g filter={`url(#${id}-shadow)`}>
          <g clipPath={`url(#${id}-zone)`}>
            <rect x={ZONE.x} y={ZONE.y} width={ZONE.w} height={ZONE.h} fill={GUARD_FILL[guard]} />
            {guard === "tortoise" && <rect x={ZONE.x} y={ZONE.y} width={ZONE.w} height={ZONE.h} filter={`url(#${id}-tortoise)`} />}
            <rect x={ZONE.x} y={ZONE.y} width={ZONE.w} height={ZONE.h} fill={`url(#${id}-sheen)`} opacity={isLightGuard(guard) ? 1 : 0.5} />
          </g>
          <rect x={ZONE.x} y={ZONE.y} width={ZONE.w} height={ZONE.h} rx={0.9} fill="none" stroke={isLightGuard(guard) ? "rgba(0,0,0,.3)" : "rgba(255,255,255,.45)"} strokeWidth="0.07" />
        </g>
      )}

      {/* Bridge (with its plate under the bridge pickup on a Tele), pickups in their slots, then the strings over them. */}
      {"plate" in BRIDGES[spec.bridge] && (
        <g filter={`url(#${id}-shadow)`}>
          <rect x={BRIDGE_X - 0.8} y={stringY(-dims.strings) - 0.9} width={slotX("bridge") - BRIDGE_X + 2.2} height={2 * dims.strings * SCALE + 1.8} rx={0.35} fill={`url(#${id}-plate)`} stroke="#6f767d" strokeWidth="0.05" />
          {[-1, 1].map((s) => <circle key={s} cx={BRIDGE_X - 0.35} cy={midY + s * (dims.strings * SCALE + 0.5)} r={0.14} fill="#7d848b" stroke="#4d535a" strokeWidth="0.03" />)}
        </g>
      )}
      <rect x={BRIDGE_X - 0.5} y={stringY(-dims.strings) - 0.45} width={0.7} height={(2 * dims.strings) * SCALE + 0.9} rx={0.15} fill={`url(#${id}-chrome)`} filter={`url(#${id}-shadow)`} />
      {spec.pickups.map((p) => (
        <g key={p.position} transform={`translate(${slotX(p.position)} ${midY}) scale(${SCALE})`}>
          <Pickup id={id} p={p} ys={ys} on={pickupOn(spec, p, settings)} />
        </g>
      ))}
      <g mask={`url(#${id}-fademask)`} strokeLinecap="round">
        {ys.map((y, i) => (
          <g key={i}>
            <line x1={BRIDGE_X} y1={stringY(y) + 0.05} x2={W} y2={stringY(y) + 0.05} stroke="#000" strokeOpacity="0.45" strokeWidth={dims.gauges[i] * SCALE + 0.05} />
            <line x1={BRIDGE_X} y1={stringY(y)} x2={W} y2={stringY(y)} stroke={spec.strings.wound === "flat" ? "#b9b4aa" : "#dfe3e7"} strokeWidth={dims.gauges[i] * SCALE} />
          </g>
        ))}
      </g>
      {spec.pickups.map((p) => (
        <Tag key={p.position} x={slotX(p.position)} y={ZONE.y + ZONE.h - 0.85} text={`${capital(p.position)} · ${PICKUP_TYPES[p.type].short}`} dim={!pickupOn(spec, p, settings)} />
      ))}

      {/* Controls, in the instrument's order. */}
      {spec.controlPlate ? (
        <g filter={`url(#${id}-shadow)`}>
          <rect x={CTRL.x} y={CTRL.y} width={CTRL.w} height={CTRL.h} rx={CTRL.h / 2} fill={`url(#${id}-plate)`} stroke="#6f767d" strokeWidth="0.05" />
          {[CTRL.x + 0.9, CTRL.x + CTRL.w - 0.9].map((x) => <circle key={x} cx={x} cy={CTRL.y + CTRL.h / 2} r={0.16} fill="#7d848b" stroke="#4d535a" strokeWidth="0.03" />)}
        </g>
      ) : (
        <rect x={CTRL.x} y={CTRL.y} width={CTRL.w} height={CTRL.h} rx={0.9} fill="#000" fillOpacity="0.38" />
      )}
      {knobs.map((k, i) => {
        const [x, y] = knobAt(i);
        const t = knobT(settings, k.name);
        return (
          <g key={k.name}>
            <Knob id={id} at={[x, y]} t={t} style={spec.knobs} r={knobR} />
            {rows === 1 ? (
              <text x={x} y={y + knobR + 1.2} textAnchor="middle" fontSize="0.75" fontWeight="600" fill={ctrlText}>{shortName(k.name)}</text>
            ) : (
              <text x={x + knobR + 0.35} y={y + 0.27} fontSize="0.75" fontWeight="600" fill={ctrlText}>{shortName(k.name)}</text>
            )}
          </g>
        );
      })}
      {selector && sel && (
        <g opacity={selAt == null ? 0.55 : 1}>
          <line x1={sel.x0} y1={sel.y} x2={sel.x1} y2={sel.y} stroke="#0d0e10" strokeWidth="0.42" strokeLinecap="round" />
          {selector.labels!.map((label, i) => (
            <g key={label}>
              <circle cx={stepX(i)} cy={sel.y} r={0.09} fill="#6b7178" />
              <text x={stepX(i)} y={sel.y + 1.97} textAnchor="middle" fontSize="0.75" fontWeight={i === selAt ? 700 : 500} fill={ctrlText} fillOpacity={i === selAt ? 1 : 0.55}>{label}</text>
            </g>
          ))}
          {selAt != null && <circle cx={stepX(selAt)} cy={sel.y} r={0.36} fill={`url(#${id}-dome)`} stroke="#3b4046" strokeWidth="0.05" />}
        </g>
      )}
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
