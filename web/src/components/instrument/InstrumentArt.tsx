import { useId } from "react";
import { cn } from "cn";
import { BRIDGES, finishOf, lookLabel, PICKUP_TYPES, type InstrumentSpec, type PickupPosition } from "../../../../shared/instrument-spec";
import type { FamilyId, InstrumentView } from "../../../../shared/parts";
import { specForLayout } from "../../../../shared/my-instruments";
import { PlateControls, PlateWhy, plateTitle } from "../ControlPlate";
import type { KnobStyle } from "../KnobDial";
import { Defs, FAMILY_DIMS, FinishFill, GUARD_FILL, isLightGuard, Pickup } from "./pieces";
import { pickupOn, type Settings } from "./settings";

/**
 * Any bass or guitar as one card, a diagram rather than a likeness: a body in the finish's color and
 * texture holding the pickup area (in the guard's material, pickups in fixed slots along the
 * strings) and, under it, the controls with their settings on the instrument's plate. Every
 * instrument uses the same frame and slots, so a new spec draws without new geometry.
 */

/** The pickup area, in drawing units. Pickups keep their real proportions (inches), scaled up by SCALE. */
const W = 26;
const H = 7.4;
const SCALE = 1.4;
const BRIDGE_X = 1.3;
/** Where each pickup position sits across the area (0 = bridge end, 1 = neck end). Same for every instrument. */
const SLOT: Record<PickupPosition, number> = { bridge: 0.3, middle: 0.5, neck: 0.7 };
const slotX = (p: PickupPosition) => W * SLOT[p];
const ZONE = { x: 0.05, y: 0.05, w: W - 0.1, h: H - 0.1 };
const LABEL = "#f3f4f6";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Tag({ x, y, text, dim }: { x: number; y: number; text: string; dim?: boolean }) {
  const w = text.length * 0.45 + 0.9;
  return (
    <g opacity={dim ? 0.5 : 1}>
      <rect x={x - w / 2} y={y - 0.55} width={w} height={1.1} rx={0.55} fill="#000" fillOpacity="0.62" />
      <text x={x} y={y + 0.26} textAnchor="middle" fontSize="0.74" fontWeight="600" fill={LABEL}>{text}</text>
    </g>
  );
}

/**
 * The pickup area: guard, bridge, pickups in their slots and the strings over them, bridge on the
 * left and lowest string on top. Pickups the tone leaves off are dimmed.
 */
export function PickupDiagram({ spec, settings, className }: { spec: InstrumentSpec; settings?: Settings; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const dims = FAMILY_DIMS[spec.family];
  const n = spec.strings.count;
  const ys = Array.from({ length: n }, (_, i) => -dims.strings + (2 * dims.strings * i) / (n - 1));
  const midY = (H - 1.0) / 2;
  const stringY = (y: number) => midY + y * SCALE;
  const guard = spec.pickguard?.material;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${spec.layout} pickups`} className={cn("block h-auto w-full", className)} fontFamily="ui-sans-serif, system-ui, sans-serif">
      <Defs id={id} />
      <defs>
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
        <mask id={`${id}-fademask`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><rect x={0} y={0} width={W - 0.4} height={H} fill={`url(#${id}-fade)`} /></mask>
      </defs>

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
        <Tag key={p.position} x={slotX(p.position)} y={H - 0.75} text={`${capital(p.position)} · ${PICKUP_TYPES[p.type].short}`} dim={!pickupOn(spec, p, settings)} />
      ))}

    </svg>
  );
}

/** The finish as a background: color, flake on metallics, flame on figured tops. Fills its parent. */
function FinishPanel({ spec }: { spec: InstrumentSpec }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const finish = finishOf(spec.body.finish);
  const S = 26;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 h-full w-full">
      <Defs id={id} />
      <defs><FinishFill id={id} finish={finish} /></defs>
      <rect width={S} height={S} fill={`url(#${id}-finish)`} />
      {finish.kind === "burst" && finish.top === "flame" && <rect width={S} height={S} filter={`url(#${id}-flame)`} />}
      {finish.kind === "solid" && finish.metallic && <rect width={S} height={S} filter={`url(#${id}-flake)`} opacity="0.2" />}
      <rect width={S} height={S} fill={`url(#${id}-coat)`} />
    </svg>
  );
}

/**
 * One instrument: name and fit, the body with its pickups and its controls on the instrument's
 * plate (chrome when the spec has one), a caption of finish and pickups on/off, then the reasons.
 * Returns null for an instrument with no spec in shared/my-instruments.ts.
 */
export function InstrumentCard({ layout, settings, family, showWhy, knobStyle }: { layout?: string; settings: InstrumentView; family?: FamilyId; showWhy: boolean; knobStyle?: KnobStyle }) {
  const spec = specForLayout(layout);
  if (!spec) return null;
  const config = spec.pickups.map((p) => PICKUP_TYPES[p.type].short).join("");
  return (
    <figure className="tj-instrument">
      <div className="tj-instrument-grid">
      <div className="tj-instrument-head">
        <span className="tj-plate-title">{plateTitle(settings, family)}</span>
        {settings.fit && <p className="tj-note">{settings.fit}</p>}
      </div>
      <div className="tj-instrument-body">
        <FinishPanel spec={spec} />
        <PickupDiagram spec={spec} settings={settings} className="relative" />
        <span className="tj-instrument-config">{config}</span>
        <PlateControls settings={settings} family={family} knobStyle={knobStyle} knobRows={spec.knobRows} className="tj-instrument-controls" plate={spec.controlPlate ? "chrome" : "panel"} />
      </div>
      <figcaption className="tj-instrument-caption flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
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
      {showWhy && <PlateWhy settings={settings} family={family} className="tj-instrument-why" />}
      </div>
    </figure>
  );
}
