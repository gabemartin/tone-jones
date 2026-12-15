/**
 * The drawn parts of an instrument diagram: finish, guard, pickups and knobs. `id` scopes the
 * gradient and filter ids to one drawing.
 */
import type { ReactNode } from "react";
import type { Finish, GuardMaterial, KnobStyle, PickupSpec } from "../../../../shared/instrument-spec";
import { SWEEP } from "../../../../shared/knob";

type Xy = readonly [number, number];

/** Per family: string spread (outer string to center, inches) and gauges, thickest first. */
export const FAMILY_DIMS = {
  guitar: { strings: 1.0, gauges: [0.075, 0.064, 0.054, 0.045, 0.036, 0.03] },
  bass: { strings: 1.1, gauges: [0.15, 0.125, 0.105, 0.088] },
} as const;

const mix = (color: string, pct: number, toward: string) => `color-mix(in srgb, ${color} ${pct}%, ${toward})`;

/* ---------- defs ---------- */

export function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-chrome`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fbfcfd" />
        <stop offset="0.45" stopColor="#aab1b9" />
        <stop offset="0.55" stopColor="#e9ecef" />
        <stop offset="1" stopColor="#7f868e" />
      </linearGradient>
      <radialGradient id={`${id}-dome`} cx="38%" cy="32%" r="70%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.5" stopColor="#c3c9cf" />
        <stop offset="1" stopColor="#6d747b" />
      </radialGradient>
      <radialGradient id={`${id}-amber`} cx="40%" cy="35%" r="70%">
        <stop offset="0" stopColor="#f2b54e" />
        <stop offset="0.6" stopColor="#a5600f" />
        <stop offset="1" stopColor="#4a2405" />
      </radialGradient>
      <radialGradient id={`${id}-gold`} cx="38%" cy="32%" r="70%">
        <stop offset="0" stopColor="#fff4c4" />
        <stop offset="0.55" stopColor="#d6b04c" />
        <stop offset="1" stopColor="#8a6a18" />
      </radialGradient>
      <linearGradient id={`${id}-cover`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#333335" />
        <stop offset="0.15" stopColor="#18181a" />
        <stop offset="1" stopColor="#0a0a0b" />
      </linearGradient>
      <linearGradient id={`${id}-rosewood`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5a3522" />
        <stop offset="0.5" stopColor="#3b2216" />
        <stop offset="1" stopColor="#24140c" />
      </linearGradient>
      <linearGradient id={`${id}-ebony`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a2220" />
        <stop offset="1" stopColor="#100c0b" />
      </linearGradient>
      <linearGradient id={`${id}-maple`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f2d49a" />
        <stop offset="0.5" stopColor="#e8c47f" />
        <stop offset="1" stopColor="#c99a55" />
      </linearGradient>
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${id}-coat`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${id}-carve`} cx="0.42" cy="0.4" r="0.6">
        <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
        <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.85" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.35" />
      </radialGradient>
      <radialGradient id={`${id}-stage`} cx="0.6" cy="0.45" r="0.8">
        <stop offset="0" stopColor="#2a2c31" />
        <stop offset="1" stopColor="#0d0e10" />
      </radialGradient>
      <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0.07" stdDeviation="0.07" floodColor="#000" floodOpacity="0.5" />
      </filter>
      <filter id={`${id}-lift`} x="-10%" y="-10%" width="120%" height="125%">
        <feDropShadow dx="0" dy="0.2" stdDeviation="0.25" floodColor="#000" floodOpacity="0.7" />
      </filter>
      <filter id={`${id}-flake`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="9" numOctaves="1" seed="4" />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.2 -1.25" />
      </filter>
      <filter id={`${id}-flame`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.25" numOctaves="2" seed="5" result="warp" />
        <feTurbulence type="fractalNoise" baseFrequency="2.2 0.1" numOctaves="2" seed="9" result="grain" />
        <feDisplacementMap in="grain" in2="warp" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="w" />
        <feColorMatrix in="w" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.03  0 0 0 0 0  0 0 0 1.8 -0.85" />
      </filter>
      {/* Red tortoise shell, from the old bass drawing with its frequencies converted to inches. */}
      <filter id={`${id}-tortoise`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.34" numOctaves="2" seed="7" result="warp" />
        <feTurbulence type="fractalNoise" baseFrequency="0.85 1.24" numOctaves="4" seed="11" result="a" />
        <feDisplacementMap in="a" in2="warp" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="aw" />
        <feColorMatrix in="aw" type="matrix" values="0 0 0 0 0.76  0 0 0 0 0.1  0 0 0 0 0.03  0 0 0 6 -3.05" result="red" />
        <feTurbulence type="fractalNoise" baseFrequency="1.05 1.43" numOctaves="3" seed="3" result="b" />
        <feDisplacementMap in="b" in2="warp" scale="2.4" xChannelSelector="G" yChannelSelector="R" result="bw" />
        <feColorMatrix in="bw" type="matrix" values="0 0 0 0 0.14  0 0 0 0 0.02  0 0 0 0 0.01  0 0 0 7 -3.6" result="dark" />
        <feTurbulence type="fractalNoise" baseFrequency="2.5 3.2" numOctaves="2" seed="29" result="c" />
        <feDisplacementMap in="c" in2="warp" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="cw" />
        <feColorMatrix in="cw" type="matrix" values="0 0 0 0 1  0 0 0 0 0.56  0 0 0 0 0.1  0 0 0 20 -13.5" result="fleck" />
        <feMerge>
          <feMergeNode in="red" />
          <feMergeNode in="dark" />
          <feMergeNode in="fleck" />
        </feMerge>
      </filter>
    </defs>
  );
}

/* ---------- finish and guard ---------- */

/** The finish as a gradient with id `${id}-finish`. */
export function FinishFill({ id, finish }: { id: string; finish: Finish }) {
  const g = `${id}-finish`;
  if (finish.kind === "burst") {
    const n = finish.colors.length;
    return (
      <radialGradient id={g} cx="0.57" cy="0.5" r="0.58">
        {finish.colors.map((c, i) => <stop key={i} offset={((i / (n - 1)) ** 0.8).toFixed(3)} stopColor={c} />)}
      </radialGradient>
    );
  }
  const c = finish.color;
  return finish.metallic ? (
    <radialGradient id={g} cx="0.45" cy="0.35" r="0.75">
      <stop offset="0" style={{ stopColor: mix(c, 70, "#fff") }} />
      <stop offset="0.45" stopColor={c} />
      <stop offset="1" style={{ stopColor: mix(c, 45, "#000") }} />
    </radialGradient>
  ) : (
    <linearGradient id={g} x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" style={{ stopColor: mix(c, 82, "#fff") }} />
      <stop offset="0.5" stopColor={c} />
      <stop offset="1" style={{ stopColor: mix(c, 70, "#000") }} />
    </linearGradient>
  );
}

export const GUARD_FILL: Record<GuardMaterial, string> = { black: "#161618", white: "#f4f2ec", cream: "#ece2c6", tortoise: "#640a04", mint: "#dfe8d4" };
export const isLightGuard = (m: GuardMaterial) => m !== "black" && m !== "tortoise";

/* ---------- pickups ---------- */

function Poles({ x, ys, r }: { x: number; ys: number[]; r: number }) {
  return <>{ys.map((y) => <circle key={y} cx={x} cy={y} r={r} fill="#d7dce1" stroke="#5d646b" strokeWidth="0.02" />)}</>;
}

const COVER_FILL: Record<PickupSpec["cover"], string> = { chrome: "chrome", black: "cover", open: "cover", white: "#f1eee6", cream: "#ece1c2" };
const fillOf = (id: string, cover: PickupSpec["cover"]) => (COVER_FILL[cover].startsWith("#") ? COVER_FILL[cover] : `url(#${id}-${COVER_FILL[cover]})`);

/** A pickup centered on (0, 0), sized to span the strings at its slot. */
export function Pickup({ id, p, ys, on }: { id: string; p: PickupSpec; ys: number[]; on: boolean }) {
  const span = ys[ys.length - 1] - ys[0];
  const box = (w: number, h: number, rx: number, fill: string, cx = 0, cy = 0) => (
    <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={rx} fill={fill} stroke={p.cover === "chrome" ? "#6f767d" : "rgba(255,255,255,.22)"} strokeWidth="0.03" />
  );
  const fill = fillOf(id, p.cover);
  let body: ReactNode;
  switch (p.type) {
    case "single":
      body = <>{box(0.72, span + 0.9, 0.3, fill)}{p.cover !== "chrome" && <Poles x={0} ys={ys} r={0.09} />}</>;
      break;
    case "p90":
      body = <>{box(1.35, span + 1.2, 0.12, fill)}<Poles x={0} ys={ys} r={0.1} /></>;
      break;
    case "humbucker":
      body = (
        <>
          {p.ring && box(1.85, span + 1.25, 0.22, p.ring === "cream" ? "#ece1c2" : "#1a1a1c")}
          {p.cover === "open" ? (
            <>{box(0.68, span + 0.65, 0.12, fill, -0.36)}{box(0.68, span + 0.65, 0.12, fill, 0.36)}<Poles x={-0.36} ys={ys} r={0.08} /><Poles x={0.36} ys={ys} r={0.08} /></>
          ) : (
            <>{box(1.45, span + 0.65, 0.12, fill)}<Poles x={-0.36} ys={ys} r={0.085} /></>
          )}
        </>
      );
      break;
    case "split-coil": {
      // Two halves: E/A toward the neck, D/G toward the bridge, two poles per string.
      const halves = [ys.slice(0, ys.length / 2), ys.slice(ys.length / 2)];
      body = halves.map((h, i) => {
        const cx = i === 0 ? -0.42 : 0.42;
        const cy = (h[0] + h[h.length - 1]) / 2;
        return (
          <g key={i}>
            {box(0.78, h[h.length - 1] - h[0] + 1.25, 0.18, fill, cx, cy)}
            <Poles x={cx} ys={h.flatMap((y) => [y - 0.2, y + 0.2])} r={0.11} />
          </g>
        );
      });
      break;
    }
    case "jazz-single":
      body = <>{box(0.8, span + 1.45, 0.4, fill)}<Poles x={0} ys={ys.flatMap((y) => [y - 0.17, y + 0.17])} r={0.09} /></>;
      break;
    case "bass-humbucker":
      body = <>{box(1.6, span + 1.4, 0.3, fill)}<Poles x={-0.4} ys={ys} r={0.18} /><Poles x={0.4} ys={ys} r={0.18} /></>;
      break;
  }
  return (
    <g opacity={on ? 1 : 0.32} filter={`url(#${id}-shadow)`} transform={p.slant ? `rotate(${p.slant})` : undefined}>
      {body}
    </g>
  );
}

/* ---------- controls ---------- */

/** A knob whose pointer sits at the tone's setting; dimmed when the tone doesn't set it. */
export function Knob({ id, at, t, style, r }: { id: string; at: Xy; t: number | null; style: KnobStyle; r: number }) {
  const a = ((-SWEEP / 2 + (t ?? 0.5) * SWEEP) * Math.PI) / 180;
  const [x, y] = at;
  const ptr = (from: number, to: number, color: string, w: number) => (
    <line x1={x + Math.sin(a) * r * from} y1={y - Math.cos(a) * r * from} x2={x + Math.sin(a) * r * to} y2={y - Math.cos(a) * r * to} stroke={color} strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <g opacity={t === null ? 0.55 : 1}>
      <circle cx={x} cy={y + r * 0.13} r={r * 1.05} fill="#000" opacity="0.4" />
      {style === "dome" && (
        <>
          <circle cx={x} cy={y} r={r} fill={`url(#${id}-dome)`} stroke="#5b6168" strokeWidth={r * 0.08} />
          {ptr(0.28, 0.83, "#1d2024", r * 0.2)}
        </>
      )}
      {style === "top-hat" && (
        <>
          <circle cx={x} cy={y} r={r} fill={`url(#${id}-amber)`} stroke="#3a1c04" strokeWidth={r * 0.06} />
          <circle cx={x} cy={y} r={r * 0.62} fill={`url(#${id}-gold)`} />
          {ptr(0.66, 0.96, "#fff3cf", r * 0.13)}
        </>
      )}
      {style === "skirted" && (
        <>
          <circle cx={x} cy={y} r={r} fill="#e9e5da" stroke="#8d897e" strokeWidth={r * 0.06} />
          <circle cx={x} cy={y} r={r * 0.7} fill="#f6f3ea" />
          {ptr(0.7, 0.98, "#222", r * 0.12)}
        </>
      )}
    </g>
  );
}
