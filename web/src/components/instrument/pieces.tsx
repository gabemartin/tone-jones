/**
 * The drawn parts of an instrument, each from its spec and body geometry. All in inches (see
 * geometry.ts); `id` scopes the gradient and filter ids to one drawing.
 */
import type { ReactNode } from "react";
import type { BridgeType, Finish, GuardMaterial, InstrumentSpec, KnobStyle, PickupSpec } from "../../../../shared/instrument-spec";
import { SWEEP } from "../../../../shared/knob";
import { fretX, smoothPath, spreadAt, type BodyGeometry, type Pt } from "./geometry";

type Xy = readonly [number, number];

/** Per family: half-widths at the nut and (extended) at the saddle, string gauges, knob size. */
export const FAMILY_DIMS = {
  guitar: { neck: [0.83, 1.22], strings: 0.69, gauges: [0.075, 0.064, 0.054, 0.045, 0.036, 0.03], knob: 0.38, inlay: 0.12 },
  bass: { neck: [0.8, 1.46], strings: 0.7, gauges: [0.15, 0.125, 0.105, 0.088], knob: 0.46, inlay: 0.16 },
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

/* ---------- body ---------- */

const BIG = { x: -30, y: -10, width: 50, height: 20 };

function FinishFill({ id, finish }: { id: string; finish: Finish }) {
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

export function Body({ id, spec, geo, finish }: { id: string; spec: InstrumentSpec; geo: BodyGeometry; finish: Finish }) {
  const d = smoothPath(geo.outline);
  const clip = `${id}-bodyclip`;
  const binding = spec.body.binding === "cream" ? "#efe3c4" : spec.body.binding === "white" ? "#f6f4ee" : null;
  return (
    <g>
      <defs>
        <FinishFill id={id} finish={finish} />
        <clipPath id={clip}><path d={d} /></clipPath>
      </defs>
      <path d={d} fill={`url(#${id}-finish)`} filter={`url(#${id}-lift)`} />
      <g clipPath={`url(#${clip})`}>
        {finish.kind === "burst" && finish.top === "flame" && <rect {...BIG} filter={`url(#${id}-flame)`} />}
        {finish.kind === "solid" && finish.metallic && <rect {...BIG} filter={`url(#${id}-flake)`} opacity="0.2" />}
        {geo.carved && <path d={d} fill={`url(#${id}-carve)`} />}
        <path d={d} fill={`url(#${id}-coat)`} />
        {binding ? (
          <path d={d} fill="none" stroke={binding} strokeWidth="0.26" />
        ) : (
          <path d={d} fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="0.14" />
        )}
      </g>
      <path d={d} fill="none" stroke="#000" strokeOpacity="0.55" strokeWidth="0.05" />
    </g>
  );
}

const GUARD_FILL: Record<GuardMaterial, string> = { black: "#161618", white: "#f4f2ec", cream: "#ece2c6", tortoise: "#640a04", mint: "#dfe8d4" };

export function Guard({ id, outline, material }: { id: string; outline: Pt[]; material: GuardMaterial }) {
  const d = smoothPath(outline);
  const clip = `${id}-guardclip`;
  const light = material !== "black" && material !== "tortoise";
  return (
    <g filter={`url(#${id}-shadow)`}>
      <clipPath id={clip}><path d={d} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect {...BIG} fill={GUARD_FILL[material]} />
        {material === "tortoise" && <rect {...BIG} filter={`url(#${id}-tortoise)`} />}
        <rect {...BIG} fill={`url(#${id}-sheen)`} opacity={light ? 1 : 0.5} />
      </g>
      {/* The bevel shows the layer under the top ply: dark on white guards, white on black ones. */}
      <path d={d} fill="none" stroke={light ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.55)"} strokeWidth="0.07" />
    </g>
  );
}

/* ---------- neck ---------- */

const MARKERS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];

export function Neck({ id, spec }: { id: string; spec: InstrumentSpec }) {
  const { scale, frets, fretboard, inlays, binding } = spec.neck;
  const dims = FAMILY_DIMS[spec.family];
  const half = (x: number) => spreadAt(x, scale, dims.neck[0], dims.neck[1]);
  const nut = -scale;
  const end = fretX(scale, frets) + 0.22;
  const outline = `M${nut} ${-half(nut)}L${end} ${-half(end)}L${end} ${half(end)}L${nut} ${half(nut)}Z`;
  const dot = fretboard === "maple" ? "#1d1d1d" : "#efe7d6";
  const mid = (n: number) => (fretX(scale, n - 1) + fretX(scale, n)) / 2;

  return (
    <g filter={`url(#${id}-shadow)`}>
      <path d={outline} fill={`url(#${id}-${fretboard})`} />
      {MARKERS.filter((n) => n <= frets).map((n) => {
        const x = mid(n);
        if (inlays === "dots") {
          const ys = n % 12 === 0 ? [-half(x) * 0.45, half(x) * 0.45] : [0];
          return ys.map((y) => <circle key={`${n}${y}`} cx={x} cy={y} r={dims.inlay} fill={dot} />);
        }
        // Trapezoids and blocks span most of the fret space and board width; trapezoids widen toward the body.
        const len = (fretX(scale, n) - fretX(scale, n - 1)) * 0.6;
        const h = half(x) * 0.62;
        const taper = inlays === "trapezoids" ? h * 0.2 : 0;
        return (
          <path key={n} d={`M${x - len / 2} ${-h + taper}L${x + len / 2} ${-h}L${x + len / 2} ${h}L${x - len / 2} ${h - taper}Z`} fill="#efe9dc" opacity="0.92" />
        );
      })}
      {Array.from({ length: frets }, (_, i) => {
        const x = fretX(scale, i + 1);
        return (
          <g key={i}>
            <line x1={x + 0.035} y1={-half(x)} x2={x + 0.035} y2={half(x)} stroke="#000" strokeOpacity="0.3" strokeWidth="0.03" />
            <line x1={x} y1={-half(x)} x2={x} y2={half(x)} stroke="#d4d8dc" strokeWidth="0.045" />
          </g>
        );
      })}
      {binding && (
        <path d={`M${nut} ${-half(nut)}L${end} ${-half(end)}M${nut} ${half(nut)}L${end} ${half(end)}`} stroke="#efe3c4" strokeWidth="0.08" />
      )}
      <path d={outline} fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="0.04" />
    </g>
  );
}

/** Where each string crosses x (top string first). */
export function stringYs(spec: InstrumentSpec, geo: BodyGeometry, x: number) {
  const n = spec.strings.count;
  const outer = spreadAt(Math.min(x, 0), spec.neck.scale, FAMILY_DIMS[spec.family].strings, geo.saddleSpread);
  return Array.from({ length: n }, (_, i) => -outer + (2 * outer * i) / (n - 1));
}

export function Strings({ spec, geo }: { spec: InstrumentSpec; geo: BodyGeometry }) {
  const color = spec.strings.wound === "flat" ? "#b9b4aa" : "#dfe3e7";
  const gauges = FAMILY_DIMS[spec.family].gauges;
  const nut = -spec.neck.scale;
  const end = BRIDGES[spec.bridge].stringEnd;
  const [a, b] = [stringYs(spec, geo, nut), stringYs(spec, geo, 0)];
  return (
    <g strokeLinecap="round" fill="none">
      {a.map((y0, i) => {
        const d = `M${nut} ${y0}L0 ${b[i]}L${end} ${b[i]}`;
        return (
          <g key={i}>
            <path d={d} transform="translate(0 0.06)" stroke="#000" strokeOpacity="0.35" strokeWidth={gauges[i] + 0.03} />
            <path d={d} stroke={color} strokeWidth={gauges[i]} />
          </g>
        );
      })}
    </g>
  );
}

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

/* ---------- bridges ---------- */

interface BridgePart {
  /** Where the strings end (anchor, ferrule or tailpiece). */
  stringEnd: number;
  draw: (id: string, ys: number[]) => ReactNode;
}

const chrome = (id: string) => `url(#${id}-chrome)`;
const screw = (x: number, y: number, r = 0.07) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill="#5d646b" />;

export const BRIDGES: Record<BridgeType, BridgePart> = {
  "tele-ashtray": {
    stringEnd: 0.75,
    draw: (id, ys) => (
      <>
        <rect x={-2.45} y={-1.7} width={3.45} height={3.4} rx={0.18} fill={chrome(id)} />
        <rect x={-2.3} y={-1.55} width={0.15} height={3.1} rx={0.05} fill="#000" opacity="0.15" />
        {[0, 2, 4].map((i) => (
          <rect key={i} x={-0.05} y={ys[i] - 0.12} width={0.36} height={ys[i + 1] - ys[i] + 0.24} rx={0.15} fill={chrome(id)} stroke="#6f767d" strokeWidth="0.02" />
        ))}
        {ys.map((y) => screw(0.75, y, 0.06))}
      </>
    ),
  },
  "strat-trem": {
    stringEnd: 0.45,
    draw: (id, ys) => (
      <>
        <rect x={-0.55} y={-1.45} width={1.55} height={2.9} rx={0.12} fill={chrome(id)} />
        {ys.map((y) => <rect key={y} x={-0.08} y={y - 0.16} width={0.48} height={0.32} rx={0.05} fill={chrome(id)} stroke="#6f767d" strokeWidth="0.02" />)}
        {[-1.2, -0.72, -0.24, 0.24, 0.72, 1.2].map((y) => screw(-0.38, y, 0.05))}
      </>
    ),
  },
  "tune-o-matic": {
    stringEnd: 1.55,
    draw: (id, ys) => (
      <>
        <rect x={-0.16} y={-1.62} width={0.32} height={3.24} rx={0.14} fill={chrome(id)} />
        {ys.map((y) => <rect key={y} x={-0.1} y={y - 0.1} width={0.2} height={0.2} rx={0.04} fill="#c9ced3" stroke="#6f767d" strokeWidth="0.02" />)}
        {screw(0, -1.5, 0.11)}
        {screw(0, 1.5, 0.11)}
        <rect x={1.38} y={-1.6} width={0.34} height={3.2} rx={0.17} fill={chrome(id)} />
        {screw(1.55, -1.42, 0.12)}
        {screw(1.55, 1.42, 0.12)}
      </>
    ),
  },
  "fender-bass": {
    stringEnd: 1.45,
    draw: (id, ys) => (
      <>
        <rect x={-0.6} y={-1.45} width={2.3} height={2.9} rx={0.1} fill={chrome(id)} />
        {ys.map((y) => (
          <g key={y}>
            <rect x={-0.1} y={y - 0.2} width={1.0} height={0.4} rx={0.08} fill={chrome(id)} stroke="#6f767d" strokeWidth="0.025" />
            {screw(0.15, y, 0.06)}
            {screw(0.6, y, 0.06)}
          </g>
        ))}
        {[-1.15, 1.15].map((y) => screw(1.45, y, 0.08))}
      </>
    ),
  },
  "musicman-bass": {
    stringEnd: 1.75,
    draw: (id, ys) => (
      <>
        <path d="M-0.7 -1.75H1.6A0.9 1.75 0 0 1 1.6 1.75H-0.7Z" fill={chrome(id)} />
        {ys.map((y) => (
          <g key={y}>
            <rect x={-0.15} y={y - 0.2} width={1.05} height={0.4} rx={0.1} fill={chrome(id)} stroke="#6f767d" strokeWidth="0.025" />
            {screw(1.75, y, 0.09)}
          </g>
        ))}
        {[-1.45, 1.45].map((y) => screw(-0.45, y, 0.08))}
      </>
    ),
  },
};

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

/** Blade (thrown along the strings) or toggle (thrown across them); shift −1 neck … +1 bridge. */
export function Selector({ at, angle, kind, shift }: { at: Xy; angle: number; kind: "blade" | "toggle"; shift: number | null }) {
  const s = shift ?? 0;
  return (
    <g transform={`translate(${at[0]} ${at[1]}) rotate(${angle})`} opacity={shift === null ? 0.55 : 1}>
      {kind === "blade" ? (
        <>
          <rect x={-0.42} y={-0.08} width={0.84} height={0.16} rx={0.08} fill="#1d1f22" />
          <rect x={s * 0.3 - 0.15} y={-0.12} width={0.3} height={0.24} rx={0.1} fill="#f3f4f6" stroke="#555" strokeWidth="0.02" />
        </>
      ) : (
        <>
          <circle r={0.5} fill="#efe6cf" stroke="rgba(0,0,0,.35)" strokeWidth="0.03" />
          <circle r={0.2} fill="#c9ced3" stroke="#6f767d" strokeWidth="0.02" />
          <line x1={0} y1={0} x2={0} y2={s * 0.42} stroke="#c9ced3" strokeWidth="0.09" strokeLinecap="round" />
          <circle cx={0} cy={s * 0.42} r={0.15} fill="#f3ecd8" stroke="rgba(0,0,0,.4)" strokeWidth="0.02" />
        </>
      )}
    </g>
  );
}

/** A chrome plate around a row of controls (Tele, Jazz, StingRay). */
export function ControlPlate({ id, points, angle, r }: { id: string; points: Xy[]; angle: number; r: number }) {
  const rad = (angle * Math.PI) / 180;
  const [ux, uy] = [Math.cos(rad), Math.sin(rad)];
  const along = points.map(([x, y]) => x * ux + y * uy);
  const across = points.map(([x, y]) => -x * uy + y * ux);
  const [lo, hi] = [Math.min(...along) - r, Math.max(...along) + r];
  const c = across.reduce((a, b) => a + b, 0) / across.length;
  return (
    <g filter={`url(#${id}-shadow)`} transform={`rotate(${angle})`}>
      <rect x={lo} y={c - r} width={hi - lo} height={2 * r} rx={r} fill={`url(#${id}-chrome)`} />
    </g>
  );
}
