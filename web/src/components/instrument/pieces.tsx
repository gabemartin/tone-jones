/**
 * The drawn parts of the instrument thumbnail: finish and guard textures, and pickups as plain
 * shapes by type. Deliberately abstract: enough to recognize the instrument, nothing more. `id`
 * scopes the gradient and filter ids to one drawing.
 */
import type { ReactNode } from "react";
import type { Finish, GuardMaterial, PickupSpec } from "../../../../shared/instrument-spec";

/** Per family: string spread (outer string to center, inches) and gauges, thickest first. */
export const FAMILY_DIMS = {
  guitar: { strings: 1.0, gauges: [0.075, 0.064, 0.054, 0.045, 0.036, 0.03] },
  bass: { strings: 1.1, gauges: [0.15, 0.125, 0.105, 0.088] },
} as const;

const mix = (color: string, pct: number, toward: string) => `color-mix(in srgb, ${color} ${pct}%, ${toward})`;

/** Textures: sheen and coat over guards and finishes, flake on metallics, flame on figured tops, tortoise guards. */
export function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${id}-coat`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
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

const COVER_FILL: Record<PickupSpec["cover"], string> = { chrome: "#9aa1a8", black: "#141416", open: "#141416", white: "#f1eee6", cream: "#ece1c2" };

/**
 * A pickup centered on (0, 0) as a plain shape that spans the strings, so a single-coil (a narrow
 * bar), a humbucker (a wide block split down the middle) and a split P (two offset halves) read
 * differently at a glance. Dimmed when the tone leaves it off.
 */
export function Pickup({ p, ys, on }: { p: PickupSpec; ys: number[]; on: boolean }) {
  const span = ys[ys.length - 1] - ys[0];
  const fill = COVER_FILL[p.cover];
  const edge = p.cover === "black" || p.cover === "open" ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.45)";
  const bar = (w: number, h: number, cx = 0, cy = 0, rx = Math.min(w, h) / 2) => (
    <rect key={`${cx},${cy}`} x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={rx} fill={fill} stroke={edge} strokeWidth="0.1" />
  );
  const h = span + 0.6;
  let body: ReactNode;
  switch (p.type) {
    case "single":
      body = bar(0.6, h);
      break;
    case "jazz-single":
      body = bar(0.7, h + 0.4);
      break;
    case "p90":
      body = bar(1.1, h, 0, 0, 0.15);
      break;
    case "humbucker":
    case "bass-humbucker": {
      // One wide block with a seam down the middle: reads as a single pickup with two coils, unlike
      // two single-coils side by side or a P-90's plain block.
      const w = p.type === "bass-humbucker" ? 1.5 : 1.3;
      body = (
        <>
          {bar(w, h, 0, 0, 0.28)}
          <line x1={0} y1={-h / 2 + 0.22} x2={0} y2={h / 2 - 0.22} stroke={edge} strokeWidth="0.12" strokeLinecap="round" />
        </>
      );
      break;
    }
    case "split-coil": {
      // Two halves offset along the strings: E/A toward the neck, D/G toward the bridge.
      const half = span / 2 + 0.35;
      body = [bar(0.65, half, -0.4, -span / 4 - 0.05, 0.2), bar(0.65, half, 0.4, span / 4 + 0.05, 0.2)];
      break;
    }
  }
  return (
    <g opacity={on ? 1 : 0.3} transform={p.slant ? `rotate(${p.slant})` : undefined}>
      {body}
    </g>
  );
}
