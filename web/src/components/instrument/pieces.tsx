/**
 * Parts of the instrument diagram. Units are SVG pixels in a 400 × 240 frame (see InstrumentArt);
 * `id` scopes gradient and filter ids to one drawing.
 */
import type { ReactNode } from "react";
import type { Finish, GuardMaterial, KnobStyle, PickupSpec } from "../../../../shared/instrument-spec";
import { SWEEP } from "../../../../shared/knob";

const mix = (color: string, pct: number, toward: string) => `color-mix(in srgb, ${color} ${pct}%, ${toward})`;
const FULL = { x: -20, y: -20, width: 440, height: 280 };
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

/* ---------- defs ---------- */

export function Defs({ id, finish }: { id: string; finish: Finish }) {
  return (
    <defs>
      <FinishFill id={id} finish={finish} />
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
        <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
        <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${id}-vignette`} cx="50%" cy="50%" r="75%">
        <stop offset="0.6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.35" />
      </radialGradient>
      <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1.4" stdDeviation="1.4" floodColor="#000" floodOpacity="0.45" />
      </filter>
      <filter id={`${id}-flake`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="1" seed="4" />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.2 -1.25" />
      </filter>
      <filter id={`${id}-flame`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="5" result="warp" />
        <feTurbulence type="fractalNoise" baseFrequency="0.12 0.0055" numOctaves="2" seed="9" result="grain" />
        <feDisplacementMap in="grain" in2="warp" scale="29" xChannelSelector="R" yChannelSelector="G" result="w" />
        <feColorMatrix in="w" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.03  0 0 0 0 0  0 0 0 1.8 -0.85" />
      </filter>
      <filter id={`${id}-tortoise`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="7" result="warp" />
        <feTurbulence type="fractalNoise" baseFrequency="0.045 0.065" numOctaves="4" seed="11" result="a" />
        <feDisplacementMap in="a" in2="warp" scale="46" xChannelSelector="R" yChannelSelector="G" result="aw" />
        <feColorMatrix in="aw" type="matrix" values="0 0 0 0 0.76  0 0 0 0 0.1  0 0 0 0 0.03  0 0 0 6 -3.05" result="red" />
        <feTurbulence type="fractalNoise" baseFrequency="0.055 0.075" numOctaves="3" seed="3" result="b" />
        <feDisplacementMap in="b" in2="warp" scale="46" xChannelSelector="G" yChannelSelector="R" result="bw" />
        <feColorMatrix in="bw" type="matrix" values="0 0 0 0 0.14  0 0 0 0 0.02  0 0 0 0 0.01  0 0 0 7 -3.6" result="dark" />
        <feTurbulence type="fractalNoise" baseFrequency="0.13 0.17" numOctaves="2" seed="29" result="c" />
        <feDisplacementMap in="c" in2="warp" scale="46" xChannelSelector="R" yChannelSelector="G" result="cw" />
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

function FinishFill({ id, finish }: { id: string; finish: Finish }) {
  const g = `${id}-finish`;
  if (finish.kind === "burst") {
    const n = finish.colors.length;
    return (
      <radialGradient id={g} cx="0.5" cy="0.42" r="0.62">
        {finish.colors.map((c, i) => <stop key={i} offset={((i / (n - 1)) ** 0.8).toFixed(3)} stopColor={c} />)}
      </radialGradient>
    );
  }
  const c = finish.color;
  return finish.metallic ? (
    <radialGradient id={g} cx="0.45" cy="0.3" r="0.8">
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

/** The whole frame in the body's finish: color, burst, metal flake or flame top. */
export function FinishPanel({ id, finish }: { id: string; finish: Finish }) {
  return (
    <>
      <rect {...FULL} fill={`url(#${id}-finish)`} />
      {finish.kind === "burst" && finish.top === "flame" && <rect {...FULL} filter={`url(#${id}-flame)`} />}
      {finish.kind === "solid" && finish.metallic && <rect {...FULL} filter={`url(#${id}-flake)`} opacity="0.2" />}
    </>
  );
}

/** Clear-coat sheen and edge darkening over everything. */
export function FrameOverlay({ id }: { id: string }) {
  return (
    <g pointerEvents="none">
      <rect {...FULL} fill={`url(#${id}-coat)`} />
      <rect {...FULL} fill={`url(#${id}-vignette)`} />
    </g>
  );
}

/* ---------- pickguard ---------- */

const GUARD_FILL: Record<GuardMaterial, string> = { black: "#161618", white: "#f4f2ec", cream: "#ece2c6", tortoise: "#640a04", mint: "#dfe8d4" };

/** A panel of the guard material behind the pickups. */
export function Guard({ id, x, y, width, height, material }: { id: string; x: number; y: number; width: number; height: number; material: GuardMaterial }) {
  const clip = `${id}-guard`;
  const light = material !== "black" && material !== "tortoise";
  const box = { x, y, width, height, rx: 14 };
  return (
    <g filter={`url(#${id}-shadow)`}>
      <clipPath id={clip}>
        <rect {...box} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect {...box} fill={GUARD_FILL[material]} />
        {material === "tortoise" && <rect {...box} filter={`url(#${id}-tortoise)`} />}
        <rect {...box} fill={`url(#${id}-sheen)`} opacity={light ? 1 : 0.5} />
      </g>
      {/* The bevel shows the ply under the top layer: dark on light guards, white on black ones. */}
      <rect {...box} fill="none" stroke={light ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.55)"} strokeWidth="1.3" />
    </g>
  );
}

/* ---------- neck, bridge, strings ---------- */

/** A stub of fretboard running off the right edge. */
export function Neck({ id, x, y0, y1, fretboard }: { id: string; x: number; y0: number; y1: number; fretboard: string }) {
  const h = y1 - y0;
  return (
    <g filter={`url(#${id}-shadow)`}>
      <rect x={x} y={y0} width={420 - x} height={h} fill={`url(#${id}-${fretboard})`} />
      {[0, 24, 50, 78].map((d) => <rect key={d} x={x + d} y={y0} width="2.2" height={h} fill="#d4d8dc" />)}
      <circle cx={x + 64} cy={y0 + h / 2} r="3.6" fill={fretboard === "maple" ? "#1d1d1d" : "#efe7d6"} />
      <rect x={x} y={y0} width={420 - x} height={h} fill="none" stroke="#000" strokeOpacity="0.35" />
    </g>
  );
}

/** A chrome bridge with one saddle per string. */
export function Bridge({ id, x, ys }: { id: string; x: number; ys: number[] }) {
  const pad = (ys[1] - ys[0]) * 0.8;
  return (
    <g filter={`url(#${id}-shadow)`}>
      <rect x={x} y={ys[0] - pad} width="36" height={ys[ys.length - 1] - ys[0] + 2 * pad} rx="4" fill={`url(#${id}-chrome)`} />
      {ys.map((y) => (
        <rect key={y} x={x + 6} y={y - 3.5} width="16" height="7" rx="2" fill={`url(#${id}-chrome)`} stroke="#6f767d" strokeWidth="0.6" />
      ))}
    </g>
  );
}

export function Strings({ x0, x1, ys, gauges, wound }: { x0: number; x1: number; ys: number[]; gauges: readonly number[]; wound: "round" | "flat" }) {
  const color = wound === "flat" ? "#b9b4aa" : "#dfe3e7";
  return (
    <g strokeLinecap="round">
      {ys.map((y, i) => (
        <g key={y}>
          <line x1={x0} y1={y + 1.4} x2={x1} y2={y + 1.4} stroke="#000" strokeOpacity="0.35" strokeWidth={gauges[i] + 0.6} />
          <line x1={x0} y1={y} x2={x1} y2={y} stroke={color} strokeWidth={gauges[i]} />
        </g>
      ))}
    </g>
  );
}

/* ---------- pickups ---------- */

function Poles({ x, ys, r }: { x: number; ys: number[]; r: number }) {
  return (
    <>
      {ys.map((y) => (
        <circle key={y} cx={x} cy={y} r={r} fill="#d7dce1" stroke="#5d646b" strokeWidth="0.5" />
      ))}
    </>
  );
}

const PLASTIC: Partial<Record<PickupSpec["cover"], string>> = { white: "#f1eee6", cream: "#ece1c2" };
const coverFill = (id: string, c: PickupSpec["cover"]) => PLASTIC[c] ?? `url(#${id}-${c === "chrome" ? "chrome" : "cover"})`;

/** One pickup centered on x, spanning the strings at ys. */
export function Pickup({ id, x, ys, p, on }: { id: string; x: number; ys: number[]; p: PickupSpec; on: boolean }) {
  const pad = (ys[1] - ys[0]) * 0.75;
  const [top, bottom] = [ys[0] - pad, ys[ys.length - 1] + pad];
  const fill = coverFill(id, p.cover);
  const stroke = p.cover === "chrome" ? "#6f767d" : "rgba(255,255,255,.22)";
  const box = (cx: number, w: number, y0: number, y1: number, rx: number, f = fill) => (
    <rect x={cx - w / 2} y={y0} width={w} height={y1 - y0} rx={rx} fill={f} stroke={stroke} strokeWidth="0.9" />
  );
  let body: ReactNode;
  switch (p.type) {
    case "single":
      body = <>{box(x, 13, top, bottom, 6.5)}{p.cover !== "chrome" && <Poles x={x} ys={ys} r={1.8} />}</>;
      break;
    case "p90":
      body = <>{box(x, 24, top, bottom, 3)}<Poles x={x} ys={ys} r={2} /></>;
      break;
    case "humbucker":
      body = (
        <>
          {p.ring && box(x, 34, top - 5, bottom + 5, 4, p.ring === "cream" ? "#ece1c2" : "#1a1a1c")}
          {p.cover === "open" ? (
            <>{box(x - 6.5, 12, top, bottom, 2)}{box(x + 6.5, 12, top, bottom, 2)}<Poles x={x - 6.5} ys={ys} r={1.6} /><Poles x={x + 6.5} ys={ys} r={1.6} /></>
          ) : (
            <>{box(x, 26, top, bottom, 2.5)}<Poles x={x + 6.5} ys={ys} r={1.7} /></>
          )}
        </>
      );
      break;
    case "split-coil": {
      // Two halves: E/A nearer the neck (right), D/G nearer the bridge, two poles per string.
      const halves = [ys.slice(0, ys.length / 2), ys.slice(ys.length / 2)];
      body = halves.map((h, i) => {
        const cx = i === 0 ? x + 8 : x - 8;
        return (
          <g key={i}>
            {box(cx, 15, h[0] - pad, h[h.length - 1] + pad, 4)}
            <Poles x={cx} ys={h.flatMap((y) => [y - 3.5, y + 3.5])} r={2} />
          </g>
        );
      });
      break;
    }
    case "jazz-single":
      body = <>{box(x, 15, top, bottom, 7.5)}<Poles x={x} ys={ys.flatMap((y) => [y - 3, y + 3])} r={1.7} /></>;
      break;
    case "bass-humbucker":
      body = <>{box(x, 30, top, bottom, 5)}<Poles x={x - 7.5} ys={ys} r={3.3} /><Poles x={x + 7.5} ys={ys} r={3.3} /></>;
      break;
  }
  return (
    <g opacity={on ? 1 : 0.32} filter={`url(#${id}-shadow)`}>
      {body}
    </g>
  );
}

/* ---------- controls ---------- */

/** A knob whose pointer sits at the tone's setting; dimmed when the tone doesn't set it. */
export function Knob({ id, x, y, t, style, r }: { id: string; x: number; y: number; t: number | null; style: KnobStyle; r: number }) {
  const a = ((-SWEEP / 2 + (t ?? 0.5) * SWEEP) * Math.PI) / 180;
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

/** A small dark label that stays readable on any finish. */
export function Tag({ x, y, text, dim }: { x: number; y: number; text: string; dim?: boolean }) {
  const w = text.length * 6.3 + 10;
  return (
    <g opacity={dim ? 0.55 : 1}>
      <rect x={x - w / 2} y={y - 7.5} width={w} height="15" rx="4" fill="#000" fillOpacity="0.62" />
      <text x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="0.4" fill="#fff" fontFamily={MONO}>
        {text}
      </text>
    </g>
  );
}

/** The pickup selector: every position labeled, the tone's position lit. */
export function Selector({ x, y, labels, value }: { x: number; y: number; labels: string[]; value: number | null }) {
  const w = segment(labels);
  return (
    <g opacity={value === null ? 0.6 : 1}>
      <rect x={x} y={y - 11} width={w * labels.length + 6} height="22" rx="11" fill="#111" fillOpacity="0.85" />
      {labels.map((l, i) => {
        const on = value === i + 1;
        const cx = x + 3 + w * i + w / 2;
        return (
          <g key={l}>
            {on && <rect x={cx - w / 2} y={y - 8} width={w} height="16" rx="8" fill="#f3f4f6" />}
            <text x={cx} y={y + 3.6} textAnchor="middle" fontSize="10" fontWeight="700" fill={on ? "#111" : "#9a9da2"} fontFamily={MONO}>
              {l.toUpperCase()}
            </text>
          </g>
        );
      })}
    </g>
  );
}

const segment = (labels: string[]) => Math.max(...labels.map((l) => l.length)) * 6.4 + 12;
