import { useId, type ReactNode } from "react";
import { cn } from "cn";
import type { ControlSetting } from "../../../shared/types";
import { layoutsOf } from "../../../shared/instruments";

/** Only the controls are read, so any family's settings view fits. */
type BassSettings = { controls: ControlSetting[] };
import { SWEEP, knobRange } from "../../../shared/knob";

/**
 * Close-up of the body between the neck and the bridge, in the finish of the bass the user owns.
 * Pickups the song leaves off are dimmed, and the knobs point at the song's setting.
 */

type Kind = "precision" | "pj" | "jazz" | "ray" | "generic";

type Finish = {
  name: string;
  body: "black" | "sunburst" | "olympic" | "candy" | "natural";
  guard: "black" | "white" | "tortoise";
  board: "rosewood" | "maple";
  strings: "flat" | "round";
};

/** The user's own basses: one per pickup layout. */
const FINISH: Record<Kind, Finish> = {
  precision: { name: "Black · black guard · flats", body: "black", guard: "black", board: "rosewood", strings: "flat" },
  pj: { name: "3-tone sunburst", body: "sunburst", guard: "white", board: "rosewood", strings: "round" },
  jazz: { name: "Olympic white · red tortoise", body: "olympic", guard: "tortoise", board: "rosewood", strings: "round" },
  ray: { name: "Candy apple red · white guard", body: "candy", guard: "white", board: "maple", strings: "round" },
  generic: { name: "Bass", body: "natural", guard: "black", board: "rosewood", strings: "round" },
};

function kindOf(layout?: string): Kind {
  if (layout === "StingRay HH") return "ray";
  if (layout === "P/J") return "pj";
  if (layout === "Jazz") return "jazz";
  if (layout === "Precision") return "precision";
  return "generic";
}

const STRINGS = [64, 78, 92, 106];
const GAUGE = [2.5, 2.1, 1.75, 1.45];
const BRIDGE_X = 318;
/** Drawing is laid out in 0–170; the frame shows extra body above and below it so it isn't a letterbox. */
const VIEW_Y = -40;
const VIEW_H = 250;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** 0–1 knob position from the song's settings; null when the song doesn't set it. */
function knobT(settings: BassSettings | undefined, name: string): number | null {
  const c = settings?.controls.find((x) => norm(x.control) === norm(name));
  if (!c?.knob) return null;
  const { t0, t1 } = knobRange(c.knob);
  return (t0 + t1) / 2;
}

function selectorPos(settings: BassSettings | undefined, name: string): number | null {
  return settings?.controls.find((x) => norm(x.control) === norm(name))?.position ?? null;
}

type Pickup = { label: string; on: boolean };

function pickupsFor(kind: Kind, s?: BassSettings): Pickup[] {
  const up = (name: string) => {
    const t = knobT(s, name);
    return t === null || t > 0.02;
  };
  if (kind === "pj") return [{ label: "P neck", on: up("P volume") }, { label: "J bridge", on: up("J volume") }];
  if (kind === "jazz") return [{ label: "J neck", on: up("Neck volume") }, { label: "J bridge", on: up("Bridge volume") }];
  if (kind === "ray") {
    const pos = selectorPos(s, "Pickup selector");
    return [
      { label: "HB neck", on: pos === null || pos >= 2 },
      { label: "HB bridge", on: pos === null || pos <= 2 },
    ];
  }
  if (kind === "precision") return [{ label: "Split-coil P", on: up("Volume") }];
  return [{ label: "Pickup", on: true }];
}

function Defs({ id, finish }: { id: string; finish: Finish }) {
  return (
    <defs>
      <radialGradient id={`${id}-sunburst`} cx="215" cy="88" r="250" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#f6c04a" />
        <stop offset="0.38" stopColor="#e08a1e" />
        <stop offset="0.62" stopColor="#9c2c0e" />
        <stop offset="0.8" stopColor="#3d1105" />
        <stop offset="1" stopColor="#140502" />
      </radialGradient>
      <radialGradient id={`${id}-candy`} cx="170" cy="40" r="330" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ff4a52" />
        <stop offset="0.35" stopColor="#c8101f" />
        <stop offset="0.75" stopColor="#7c0711" />
        <stop offset="1" stopColor="#3e0308" />
      </radialGradient>
      <linearGradient id={`${id}-black`} x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#2b2b2d" />
        <stop offset="1" stopColor="#060607" />
      </linearGradient>
      <linearGradient id={`${id}-olympic`} x1="0" y1="0" x2="0.3" y2="1">
        <stop offset="0" stopColor="#f6f1e4" />
        <stop offset="1" stopColor="#d9cfb8" />
      </linearGradient>
      <linearGradient id={`${id}-natural`} x1="0" y1="0" x2="0.3" y2="1">
        <stop offset="0" stopColor="#d9b98a" />
        <stop offset="1" stopColor="#a77c4c" />
      </linearGradient>
      <linearGradient id={`${id}-coat`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
        <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.05" />
      </linearGradient>
      <radialGradient id={`${id}-vignette`} cx="50%" cy="50%" r="75%">
        <stop offset="0.6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.35" />
      </radialGradient>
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
      <linearGradient id={`${id}-cover`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#333335" />
        <stop offset="0.12" stopColor="#18181a" />
        <stop offset="1" stopColor="#0a0a0b" />
      </linearGradient>
      <linearGradient id={`${id}-rosewood`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5a3522" />
        <stop offset="0.5" stopColor="#3b2216" />
        <stop offset="1" stopColor="#24140c" />
      </linearGradient>
      <linearGradient id={`${id}-maple`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f2d49a" />
        <stop offset="1" stopColor="#d6ad66" />
      </linearGradient>
      <linearGradient id={`${id}-guardsheen`} x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity={finish.guard === "white" ? 0.3 : finish.guard === "tortoise" ? 0.16 : 0.14} />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1.4" stdDeviation="1.4" floodColor="#000" floodOpacity="0.45" />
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

function Guard({ id, d, finish }: { id: string; d: string; finish: Finish }) {
  const clip = `${id}-guardclip-${d.length}`;
  const edge = finish.guard === "white" ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.55)";
  return (
    <g filter={`url(#${id}-shadow)`}>
      <clipPath id={clip}>
        <path d={d} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect x="-20" y="-20" width="440" height="210" fill={finish.guard === "white" ? "#f4f2ec" : finish.guard === "black" ? "#161618" : "#640a04"} />
        {finish.guard === "tortoise" && <rect x="-20" y="-20" width="440" height="210" filter={`url(#${id}-tortoise)`} />}
        <rect x="-20" y="-20" width="440" height="210" fill={`url(#${id}-guardsheen)`} />
      </g>
      <path d={d} fill="none" stroke={edge} strokeWidth="1.3" />
    </g>
  );
}

function Poles({ x, ys, r = 1.9 }: { x: number; ys: number[]; r?: number }) {
  return (
    <>
      {ys.map((y) => (
        <circle key={y} cx={x} cy={y} r={r} fill="#d7dce1" stroke="#5d646b" strokeWidth="0.5" />
      ))}
    </>
  );
}

/** Split-coil P: two staggered halves, two poles per string. */
function SplitCoil({ id, on }: { id: string; on: boolean }) {
  return (
    <g opacity={on ? 1 : 0.32} filter={`url(#${id}-shadow)`}>
      <rect x="124" y="51" width="24" height="40" rx="6" fill={`url(#${id}-cover)`} stroke="rgba(255,255,255,.22)" strokeWidth="0.9" />
      <rect x="146" y="79" width="24" height="40" rx="6" fill={`url(#${id}-cover)`} stroke="rgba(255,255,255,.22)" strokeWidth="0.9" />
      <Poles x={136} ys={[60, 68, 74, 82]} r={2.2} />
      <Poles x={158} ys={[88, 96, 102, 110]} r={2.2} />
    </g>
  );
}

/** Jazz single coil: rounded ends, eight poles. */
function JCoil({ id, x, on }: { id: string; x: number; on: boolean }) {
  return (
    <g opacity={on ? 1 : 0.32} filter={`url(#${id}-shadow)`}>
      <rect x={x} y="48" width="20" height="74" rx="10" fill={`url(#${id}-cover)`} stroke="rgba(255,255,255,.22)" strokeWidth="0.9" />
      <Poles x={x + 10} ys={STRINGS.flatMap((y) => [y - 3.4, y + 3.4])} r={1.8} />
    </g>
  );
}

/** Music Man–style humbucker: two coils, one big pole per string each. */
function Humbucker({ id, x, on }: { id: string; x: number; on: boolean }) {
  return (
    <g opacity={on ? 1 : 0.32} filter={`url(#${id}-shadow)`}>
      <rect x={x} y="47" width="38" height="76" rx="7" fill={`url(#${id}-cover)`} stroke="rgba(255,255,255,.22)" strokeWidth="0.9" />
      <Poles x={x + 11} ys={STRINGS} r={3.6} />
      <Poles x={x + 27} ys={STRINGS} r={3.6} />
    </g>
  );
}

function Bridge({ id, wide }: { id: string; wide?: boolean }) {
  const w = wide ? 52 : 44;
  return (
    <g filter={`url(#${id}-shadow)`}>
      <rect x={BRIDGE_X} y="48" width={w} height="76" rx="4" fill={`url(#${id}-chrome)`} />
      {STRINGS.map((y) => (
        <g key={y}>
          <rect x={BRIDGE_X + 6} y={y - 4.5} width="20" height="9" rx="2" fill={`url(#${id}-chrome)`} stroke="#6f767d" strokeWidth="0.6" />
          <circle cx={BRIDGE_X + 11} cy={y} r="1.3" fill="#575d63" />
          <circle cx={BRIDGE_X + 21} cy={y} r="1.3" fill="#575d63" />
        </g>
      ))}
      {[56, 116].map((y) => (
        <circle key={y} cx={BRIDGE_X + w - 8} cy={y} r="1.6" fill="#5d646b" />
      ))}
    </g>
  );
}

/** Chrome dome knob whose pointer sits at the song's setting. */
function Knob({ id, x, y, t }: { id: string; x: number; y: number; t: number | null }) {
  const a = ((-SWEEP / 2 + (t ?? 0.5) * SWEEP) * Math.PI) / 180;
  return (
    <g opacity={t === null ? 0.55 : 1}>
      <circle cx={x} cy={y + 1.2} r="9.5" fill="#000" opacity="0.35" />
      <circle cx={x} cy={y} r="9" fill={`url(#${id}-dome)`} stroke="#5b6168" strokeWidth="0.7" />
      <line x1={x + Math.sin(a) * 2.5} y1={y - Math.cos(a) * 2.5} x2={x + Math.sin(a) * 7.5} y2={y - Math.cos(a) * 7.5} stroke="#1d2024" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

function Plate({ id, x, y, w, rotate, children, teardrop }: { id: string; x: number; y: number; w: number; rotate: number; children: ReactNode; teardrop?: boolean }) {
  const h = 26;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <g filter={`url(#${id}-shadow)`}>
        {teardrop ? (
          <path d={`M${-w / 2} 0C${-w / 2} -16 ${-w / 4} -17 0 -14L${w / 2 - 8} -6C${w / 2} -3 ${w / 2} 3 ${w / 2 - 8} 6L0 14C${-w / 4} 17 ${-w / 2} 16 ${-w / 2} 0Z`} fill={`url(#${id}-chrome)`} />
        ) : (
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={`url(#${id}-chrome)`} />
        )}
      </g>
      {children}
    </g>
  );
}

function Neck({ id, finish }: { id: string; finish: Finish }) {
  const maple = finish.board === "maple";
  return (
    <g filter={`url(#${id}-shadow)`}>
      <rect x="-10" y="50" width="64" height="70" fill={`url(#${id}-${finish.board})`} />
      {[6, 34].map((x) => (
        <rect key={x} x={x} y="50" width="2.4" height="70" fill="#d4d8dc" />
      ))}
      <circle cx="20" cy="85" r="3.6" fill={maple ? "#1d1d1d" : "#efe7d6"} />
      <rect x="-10" y="50" width="64" height="70" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1" />
    </g>
  );
}

function Strings({ finish }: { finish: Finish }) {
  const color = finish.strings === "flat" ? "#b9b4aa" : "#dfe3e7";
  return (
    <g strokeLinecap="round">
      {STRINGS.map((y, i) => (
        <g key={y}>
          <line x1="-10" y1={y + 1.4} x2={BRIDGE_X + 14} y2={y + 1.4} stroke="#000" strokeOpacity="0.35" strokeWidth={GAUGE[i] + 0.6} />
          <line x1="-10" y1={y} x2={BRIDGE_X + 14} y2={y} stroke={color} strokeWidth={GAUGE[i]} />
        </g>
      ))}
    </g>
  );
}

const P_GUARD = "M-12 30C40 22 120 18 182 26C214 30 222 44 206 54C190 62 182 66 182 80C182 98 198 108 214 118C230 128 232 144 216 152C170 162 70 160 -12 152Z";
const JAZZ_GUARD = "M-12 28C60 20 150 16 222 26C246 30 250 44 238 54C228 66 230 98 244 112C254 124 250 140 232 146C160 158 60 156 -12 148Z";
const RAY_GUARD = "M-12 32C90 22 230 24 294 42C316 50 322 96 314 120Q308 136 290 140C200 156 70 156 -12 146Z";

function Body({ id, kind, finish, pickups, settings }: { id: string; kind: Kind; finish: Finish; pickups: Pickup[]; settings?: BassSettings }) {
  const knobs = (layoutsOf("bass").find((l) => kindOf(l.label) === kind)?.controls ?? []).filter((c) => c.kind === "knob");
  const t = (i: number) => (knobs[i] ? knobT(settings, knobs[i].name) : null);
  const pos = selectorPos(settings, "Pickup selector");
  return (
    <>
      {kind === "precision" || kind === "pj" || kind === "generic" ? (
        <Guard id={id} d={P_GUARD} finish={finish} />
      ) : kind === "jazz" ? (
        <Guard id={id} d={JAZZ_GUARD} finish={finish} />
      ) : (
        <Guard id={id} d={RAY_GUARD} finish={finish} />
      )}
      <Neck id={id} finish={finish} />

      {(kind === "precision" || kind === "pj" || kind === "generic") && <SplitCoil id={id} on={pickups[0].on} />}
      {kind === "pj" && <JCoil id={id} x={266} on={pickups[1].on} />}
      {kind === "jazz" && (
        <>
          <JCoil id={id} x={178} on={pickups[0].on} />
          <JCoil id={id} x={266} on={pickups[1].on} />
        </>
      )}
      {kind === "ray" && (
        <>
          <Humbucker id={id} x={116} on={pickups[0].on} />
          <Humbucker id={id} x={216} on={pickups[1].on} />
        </>
      )}

      <Bridge id={id} wide={kind === "ray"} />
      <Strings finish={finish} />

      {kind === "precision" && (
        <Plate id={id} x={306} y={150} w={78} rotate={-12}>
          <Knob id={id} x={-17} y={0} t={t(0)} />
          <Knob id={id} x={17} y={0} t={t(1)} />
        </Plate>
      )}
      {kind === "pj" && (
        <Plate id={id} x={300} y={150} w={104} rotate={-12}>
          <Knob id={id} x={-32} y={0} t={t(0)} />
          <Knob id={id} x={0} y={0} t={t(1)} />
          <Knob id={id} x={32} y={0} t={t(2)} />
        </Plate>
      )}
      {kind === "jazz" && (
        <Plate id={id} x={326} y={150} w={104} rotate={-14}>
          <Knob id={id} x={-32} y={0} t={t(0)} />
          <Knob id={id} x={0} y={0} t={t(1)} />
          <Knob id={id} x={32} y={0} t={t(2)} />
        </Plate>
      )}
      {kind === "ray" && (
        <Plate id={id} x={338} y={150} w={112} rotate={-8} teardrop>
          <Knob id={id} x={-38} y={0} t={t(0)} />
          <Knob id={id} x={-16} y={0} t={t(1)} />
          <Knob id={id} x={6} y={0} t={t(2)} />
          <rect x="22" y="-5" width="20" height="10" rx="5" fill="#2a2d31" />
          <circle cx={pos === 1 ? 37 : pos === 3 ? 27 : 32} cy="0" r="3.4" fill="#f3f4f6" stroke="#555" strokeWidth="0.6" />
        </Plate>
      )}
      {kind === "generic" && (
        <Plate id={id} x={306} y={150} w={78} rotate={-12}>
          <Knob id={id} x={-17} y={0} t={null} />
          <Knob id={id} x={17} y={0} t={null} />
        </Plate>
      )}
    </>
  );
}

export function BassIllustration({ layout, settings, className }: { layout?: string; settings?: BassSettings; className?: string }) {
  const id = useId().replace(/:/g, "");
  const kind = kindOf(layout);
  const finish = FINISH[kind];
  const pickups = pickupsFor(kind, settings);
  const config = kind === "ray" ? "HH" : kind === "jazz" ? "JJ" : kind === "pj" ? "P/J" : kind === "precision" ? "P" : "";

  return (
    <figure className={cn("flex flex-col gap-2", className)}>
      <div className="relative overflow-hidden rounded-lg ring-1 ring-black/40">
        <svg viewBox={`0 ${VIEW_Y} 400 ${VIEW_H}`} role="img" aria-label={`${layout ?? "Bass"}, ${finish.name}`} className="block h-auto w-full">
          <Defs id={id} finish={finish} />
          <rect y={VIEW_Y} width="400" height={VIEW_H} fill={`url(#${id}-${finish.body})`} />
          <Body id={id} kind={kind} finish={finish} pickups={pickups} settings={settings} />
          <rect y={VIEW_Y} width="400" height={VIEW_H} fill={`url(#${id}-coat)`} pointerEvents="none" />
          <rect y={VIEW_Y} width="400" height={VIEW_H} fill={`url(#${id}-vignette)`} pointerEvents="none" />
        </svg>
        {config && (
          <span className="absolute top-2 left-2 rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm">
            {config}
          </span>
        )}
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">{finish.name}</span>
        {pickups.map((p) => (
          <span key={p.label} className="inline-flex items-center gap-1">
            <span className={cn("size-1.5 rounded-full", p.on ? "bg-[#3fcf7a] shadow-[0_0_4px_#3fcf7a]" : "ring-1 ring-muted-foreground")} />
            {p.label} {p.on ? "on" : "off"}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
