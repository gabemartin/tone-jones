import { createContext, useContext, useId, type CSSProperties, type ReactNode } from "react";
import { GB_EQ_BANDS, type GarageBandAmp, type GBControl } from "../../../shared/types";
import { SWEEP, knobRange, type Knob } from "../../../shared/knob";
import { menuName, modelName, toTen } from "../../../shared/garageband";

/**
 * A read-only replica of GarageBand's Bass Amp Designer. Each amp has its own faceplate art
 * (Classic, Flip-Top, Modern) but the same controls in the same places; the Direct Box has its own
 * page. The recommended value is shown on the control and printed beneath it. Controls with no
 * recommendation are dimmed and read "—" (leave them as loaded).
 */

const BLUE = "#3f93dc";
const LIT = "#8fdcff";
const BRUSHED = "repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 1px,transparent 1px 3px)";

type FaceKind = "classic" | "flip" | "modern";
interface Face {
  kind: FaceKind;
  plate: CSSProperties;
  ink: string;
  faint: string;
  caps: boolean;
}
const FACES: Record<FaceKind, Face> = {
  classic: { kind: "classic", plate: { background: `${BRUSHED},linear-gradient(#d3d6da,#b4b8bd)` }, ink: "#2b2e33", faint: "#4a4e54", caps: false },
  flip: { kind: "flip", plate: { background: `${BRUSHED},linear-gradient(#e2eaef,#b5c3cc)` }, ink: "#1d2328", faint: "#4a5560", caps: true },
  modern: { kind: "modern", plate: { background: "linear-gradient(#232325,#141415)" }, ink: "#d6d6d8", faint: "#8a8d92", caps: true },
};
const faceFor = (amp?: GarageBandAmp["amp"]): Face => FACES[amp === "Flip Top Amp" ? "flip" : amp === "Modern Amp" ? "modern" : "classic"];
const FaceCtx = createContext<Face>(FACES.classic);
const useFace = () => useContext(FaceCtx);

const span = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`);
export const tenLabel = (k?: Knob) => (k ? (({ from, to }) => span(Math.min(from, to), Math.max(from, to)))(toTen(k)) : "—");

const polar = (c: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [c + r * Math.cos(a), c + r * Math.sin(a)] as const;
};
const arc = (c: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(c, r, a0);
  const [x1, y1] = polar(c, r, a1);
  return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};
const angle = (t: number) => -SWEEP / 2 + t * SWEEP;

/**
 * Classic: black skirt, chrome cap, blue ticks. Flip-Top: glossy black knob with a white pointer.
 * Modern: small knurled knob with 0–10 printed around it.
 */
export function GBKnob({ knob, size = 62, tick = BLUE, variant = "classic" }: { knob?: Knob; size?: number; tick?: string; variant?: FaceKind }) {
  const id = useId();
  const c = 32;
  const { t0, t1 } = knob ? knobRange(knob) : { t0: 0.5, t1: 0.5 };
  const a0 = angle(t0);
  const a1 = Math.max(angle(t1), a0 + 2);
  const mid = (angle(t0) + angle(t1)) / 2;
  const lit = (r: number, w: number) =>
    knob && <path d={arc(c, r, a0, a1)} fill="none" stroke={LIT} strokeWidth={w} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 3px ${LIT})` }} />;
  const ticks = (r0: number, r1: number, color: string, width: number) =>
    Array.from({ length: 11 }, (_, i) => {
      const [x0, y0] = polar(c, r0, angle(i / 10));
      const [x1, y1] = polar(c, r1, angle(i / 10));
      return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeWidth={width} strokeLinecap="round" />;
    });
  const pointer = (r0: number, r1: number, color: string, width: number) => {
    const [px, py] = polar(c, r1, mid);
    const [qx, qy] = polar(c, r0, mid);
    return <line x1={qx} y1={qy} x2={px} y2={py} stroke={color} strokeWidth={width} strokeLinecap="round" />;
  };

  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={knob ? "" : "opacity-40"}>
      <defs>
        <radialGradient id={`${id}b`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor={variant === "flip" ? "#4a4a4a" : "#5a5a5a"} />
          <stop offset="1" stopColor={variant === "flip" ? "#030303" : "#0d0d0d"} />
        </radialGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2f2f2" />
          <stop offset="1" stopColor="#9a9a9a" />
        </linearGradient>
      </defs>
      {variant === "classic" && (
        <>
          {ticks(25, 29, tick, 2)}
          {lit(29.5, 4.5)}
          <circle cx={c} cy={c + 1.5} r="21" fill="#000" opacity=".45" />
          <circle cx={c} cy={c} r="20" fill={`url(#${id}b)`} stroke="#000" strokeWidth="1" />
          <circle cx={c} cy={c} r="14" fill={`url(#${id}c)`} stroke="#555" strokeWidth=".75" />
          {pointer(5, 13, "#111", 2.5)}
        </>
      )}
      {variant === "flip" && (
        <>
          {ticks(26, 28.5, "#5b6670", 1.25)}
          {lit(29.5, 4)}
          <circle cx={c} cy={c + 2} r="21" fill="#000" opacity=".35" />
          <circle cx={c} cy={c} r="20" fill={`url(#${id}b)`} stroke="#000" strokeWidth="1" />
          <ellipse cx={c - 5} cy={c - 8} rx="8" ry="4" fill="#fff" opacity=".12" />
          {pointer(4, 18, "#f2f2f2", 2.5)}
        </>
      )}
      {variant === "modern" && (
        <>
          {Array.from({ length: 11 }, (_, i) => {
            const [x, y] = polar(c, 27, angle(i / 10));
            return (
              <text key={i} x={x} y={y + 2.2} textAnchor="middle" fontSize="6.5" fontFamily="ui-sans-serif,system-ui" fill="#e6e6e6">
                {i}
              </text>
            );
          })}
          {lit(21.5, 3.5)}
          <circle cx={c} cy={c + 1.5} r="18" fill="#000" opacity=".5" />
          <circle cx={c} cy={c} r="17" fill={`url(#${id}b)`} stroke="#000" strokeWidth="1" />
          <circle cx={c} cy={c} r="16" fill="none" stroke="#2c2c2c" strokeWidth="2" strokeDasharray="1.2 1.2" />
          {pointer(9, 15, "#f2f2f2", 2)}
        </>
      )}
    </svg>
  );
}

/** Two-position switch with labels above/below: a chrome bat on Classic and Flip-Top, a square button on Modern. */
function BatToggle({ up, top, bottom }: { up?: boolean; top: string; bottom: string }) {
  const face = useFace();
  const set = up !== undefined;
  const lab = (on: boolean) => `text-[11px] leading-none ${face.caps ? "uppercase" : ""} ${set && on ? "font-semibold" : ""}`;
  const color = (on: boolean) => ({ color: set && on ? (face.kind === "modern" ? LIT : "#0b2a4a") : face.faint });
  return (
    <div className={`flex flex-col items-center gap-1 ${set ? "" : "opacity-45"}`}>
      <span className={lab(!!up)} style={color(!!up)}>{top}</span>
      {face.kind === "modern" ? (
        <svg viewBox="0 0 24 30" width="22" height="28" aria-hidden>
          <rect x="4" y="2" width="16" height="26" rx="2" fill="#0b0b0b" stroke="#444" />
          {set && <rect x="6" y={up ? 4 : 15} width="12" height="11" rx="1.5" fill="#3a3a3c" />}
        </svg>
      ) : (
        <svg viewBox="0 0 24 30" width="22" height="28" aria-hidden>
          <circle cx="12" cy="15" r="9" fill="#d7d9dc" stroke="#6b6e72" />
          <circle cx="12" cy="15" r="5" fill="#2b2b2b" />
          <rect x="9.5" y={set ? (up ? 2 : 15) : 9} width="5" height={set ? 13 : 12} rx="2.5" fill="#111" />
        </svg>
      )}
      <span className={lab(set && !up)} style={color(set && !up)}>{bottom}</span>
    </div>
  );
}

/** Rectangular rocker from the switch row; `lit` picks the active segment. */
function Rocker({ segments, lit }: { segments: number; lit?: number }) {
  return (
    <div className="flex h-[22px] w-[60px] overflow-hidden rounded-[3px] border border-black/70 bg-[#1b1b1b] p-[2px] shadow-[inset_0_1px_2px_rgba(0,0,0,.8)]">
      {Array.from({ length: segments }, (_, i) => (
        <div
          key={i}
          className="flex-1 rounded-[2px]"
          style={i === lit ? { background: "linear-gradient(#5a5d61,#2e3033)", boxShadow: `inset 0 0 0 1px ${LIT}` } : undefined}
        />
      ))}
    </div>
  );
}

function Label({ children }: { children: ReactNode }) {
  const face = useFace();
  return (
    <span className={`text-[12px] ${face.caps ? "uppercase tracking-wide" : ""}`} style={{ color: face.ink }}>
      {children}
    </span>
  );
}

function LeaveAsIs() {
  return <span className="rounded px-1.5 py-0.5 text-[11px] italic" style={{ color: useFace().faint }}>leave as is</span>;
}

function SwitchCell({ label, state, segments, lit, c, why, src }: { label: string; state: string; segments: number; lit?: number; c: GBControl; why?: string; src?: number }) {
  return (
    <div className="flex flex-col items-center gap-1" title={why}>
      <Label>{label}</Label>
      <Rocker segments={segments} lit={lit} />
      {lit === undefined ? <LeaveAsIs /> : <Reading value={state} c={c} src={src} />}
    </div>
  );
}

export function Reading({ value, src }: { value: string; c?: GBControl; src?: number }) {
  const unset = value === "—";
  const cls = unset ? "text-[#6b6f75]" : src ? "bg-[#0e3b22] text-[#b6f5c9] ring-1 ring-[#3fcf7a]" : "bg-[#0f2236] text-[#bfe9ff]";
  return (
    <span
      title={src ? `Documented: source [${src}]` : unset ? "No setting: leave as loaded" : "Inferred: a starting point, adjust by ear"}
      className={`rounded-[3px] px-1.5 py-px font-mono text-[12px] font-semibold leading-tight ${cls}`}
    >
      {value}
      {src && <span className="ml-1 text-[10px] text-[#7ee2a3]">✓[{src}]</span>}
    </span>
  );
}

function KnobCell({ label, knob, why, src }: { label: string; knob?: Knob; why?: string; src?: number }) {
  const face = useFace();
  return (
    <div className="flex flex-col items-center gap-0.5" title={why}>
      <GBKnob knob={knob} variant={face.kind} />
      <Label>{label}</Label>
      <Reading value={tenLabel(knob)} src={src} />
    </div>
  );
}

/** Classic: blue box with the title on its border. Flip-Top and Modern: "— TITLE —" over the controls. */
function Group({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  const face = useFace();
  if (face.kind === "classic") {
    return (
      <div className={`relative rounded-[3px] border-2 px-3 pb-2 pt-4 ${className}`} style={{ borderColor: BLUE }}>
        <span className="absolute -top-[9px] left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#c5c8cc] px-1.5 text-[12px] font-medium uppercase leading-none tracking-wide text-[#2b2e33]">
          {title}
        </span>
        <div className="flex items-end justify-center gap-3">{children}</div>
      </div>
    );
  }
  const rule = <span className="h-px flex-1 opacity-50" style={{ background: face.ink }} />;
  return (
    <div className={`flex flex-col gap-2 px-1 pb-2 ${className}`}>
      <div className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-wide" style={{ color: face.ink }}>
        {rule}
        {title}
        {rule}
      </div>
      <div className="flex items-end justify-center gap-3">{children}</div>
    </div>
  );
}

/** The small LED beside the EQ (blue) and compressor (green) on switches. */
const Led = ({ on, color }: { on?: boolean; color: string }) => (
  <span className="absolute -right-1 top-0 h-2 w-2 rounded-full" style={on ? { background: color, boxShadow: `0 0 4px ${color}` } : { background: "#555" }} />
);

/** The small slider button at the right of the switch row that shows the extra graphic EQ. */
function EqButton({ on, why }: { on?: boolean; why?: string }) {
  const set = on !== undefined;
  return (
    <div className="flex flex-col items-center gap-1" title={why ?? "Shows the graphic EQ in the top of the amp."}>
      <Label>graphic eq</Label>
      <div
        className={`flex h-[22px] w-[30px] items-center justify-center rounded-[3px] border border-black/70 ${set ? "" : "opacity-45"}`}
        style={{ background: on ? "linear-gradient(#4f8fe6,#2c62b8)" : "#1b1b1b" }}
      >
        <svg viewBox="0 0 18 12" width="18" height="12" aria-hidden>
          {[3, 9, 15].map((x, i) => (
            <g key={x} stroke={on ? "#fff" : "#9a9da1"} strokeWidth="1.5" strokeLinecap="round">
              <line x1={x} y1="1" x2={x} y2="11" />
              <line x1={x - 2} y1={[4, 8, 5][i]} x2={x + 2} y2={[4, 8, 5][i]} />
            </g>
          ))}
        </svg>
      </div>
      {set ? <Reading value={on ? "on" : "off"} /> : <LeaveAsIs />}
    </div>
  );
}

/** Small square push button with a lit state, as on the graphic EQ and the Direct Box. */
function Push({ on, label, sub }: { on?: boolean; label: string; sub?: string }) {
  const set = on !== undefined;
  return (
    <div className={`flex flex-col items-center gap-1 ${set ? "" : "opacity-45"}`}>
      <span className="text-[11px] uppercase leading-none tracking-wide text-[#d6d6d8]">{label}</span>
      <div
        className="h-[20px] w-[22px] rounded-[3px] border border-black/80"
        style={{ background: "linear-gradient(#4a4b4e,#1d1e20)", boxShadow: on ? `inset 0 0 0 1.5px ${LIT}, 0 0 4px ${LIT}` : "inset 0 1px 0 #666" }}
      />
      {sub && <span className="text-[11px] uppercase leading-none tracking-wide text-[#d6d6d8]">{sub}</span>}
    </div>
  );
}

/** The 7-band graphic EQ that appears in the top of the amp when the slider button is on. */
function GraphicEq({ eq, why }: { eq: NonNullable<GarageBandAmp["graphicEq"]>; why?: string }) {
  const bands = eq.bands ?? [];
  const pos = (db: number) => 50 - (Math.max(-12, Math.min(12, db)) / 12) * 42; // % from top
  return (
    <div title={why} className="flex gap-4 rounded-[6px] border border-[#555] bg-[#101011]/90 p-3 pr-4 shadow-[inset_0_1px_4px_rgba(0,0,0,.8)]">
      <div className="flex flex-col items-center justify-between gap-2 py-1">
        <Push on label="type" />
        <div className="flex flex-col items-center gap-1">
          <Push on={eq.position ? eq.position === "pre" : undefined} label="pre" sub="post" />
          {eq.position && <Reading value={eq.position} />}
        </div>
      </div>
      <div className="flex gap-2.5">
        {GB_EQ_BANDS.map((hz, i) => {
          const db = bands[i] ?? 0;
          return (
            <div key={hz} className="flex flex-col items-center gap-1">
              <span className="h-4 font-mono text-[11px] font-semibold text-[#bfe9ff]">{bands[i] !== undefined ? (db > 0 ? `+${db}` : `${db}`) : ""}</span>
              <div className="relative h-[96px] w-6">
                <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 rounded bg-[#000] shadow-[0_0_0_1px_#333]" />
                <div className="absolute inset-x-1 top-1/2 h-px bg-[#666]" />
                <div
                  className="absolute left-0 h-[10px] w-6 -translate-y-1/2 rounded-[2px] border border-black/60"
                  style={{ top: `${pos(db)}%`, background: "linear-gradient(#f4f4f4,#bdbdbd 50%,#8e8e8e)" }}
                />
              </div>
              <span className="text-[11px] text-[#c9cbce]">{hz}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const Screw = ({ className = "" }: { className?: string }) => (
  <span className={`absolute h-3 w-3 rounded-full bg-[radial-gradient(circle_at_35%_35%,#999,#333)] shadow-[0_0_0_1px_#111] ${className}`} />
);

/** The top half of the head: the amp's own art, with the graphic EQ at the right when it's on. */
function Upper({ amp, eq }: { amp?: GarageBandAmp["amp"]; eq?: ReactNode }) {
  const face = useFace();
  const name = menuName(amp) ?? "Amp not set";

  if (face.kind === "flip") {
    const block = <div className="h-[120px] w-[150px] rounded-[6px] bg-[linear-gradient(#2a2a2a,#151515)] shadow-[inset_0_0_0_1px_#000,inset_0_2px_0_#3a3a3a]" />;
    return (
      <div className="flex items-end justify-between gap-6 px-8 pt-5" style={{ background: "repeating-linear-gradient(45deg,#3b3b3b 0 1px,#262626 1px 3px),#2a2a2a" }}>
        {block}
        <div className="relative flex h-[130px] flex-1 items-center justify-center">
          <div className="absolute inset-x-6 bottom-0 flex justify-around">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-[70px] w-[18px] rounded-t-full bg-[radial-gradient(ellipse_at_50%_70%,rgba(255,150,60,.55),rgba(255,120,40,.12)_60%,transparent_75%)] ring-1 ring-white/10" />
            ))}
          </div>
          <div className="relative rounded-[4px] border border-white/25 bg-white/10 px-5 py-3 text-2xl font-black italic tracking-tight text-[#e8e8e8] backdrop-blur-[1px]">
            {name}
          </div>
        </div>
        {eq ? <div className="pb-3">{eq}</div> : block}
      </div>
    );
  }

  if (face.kind === "modern") {
    const handle = <div className="h-[110px] w-[16px] rounded-[4px] bg-[linear-gradient(90deg,#0c0c0c,#2a2a2a,#0c0c0c)] shadow-[0_0_0_1px_#000]" />;
    return (
      <div className="relative flex min-h-[150px] items-center gap-6 bg-[#18181a] px-5 py-4">
        <Screw className="left-2 top-2" />
        <Screw className="bottom-2 left-2" />
        <Screw className="right-2 top-2" />
        <Screw className="bottom-2 right-2" />
        {handle}
        <div className="flex flex-1 items-center justify-between gap-6 pl-4">
          <span className="border-b-2 border-[#9a9a9a] pb-0.5 font-serif text-4xl font-bold italic tracking-tight text-[#d9d9d9] [text-shadow:0_1px_0_#fff3,0_-1px_0_#000]">
            {name}
          </span>
          {eq}
        </div>
        {handle}
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[150px] items-end justify-between gap-6 px-8 pb-4 pt-6"
      style={{ background: "repeating-linear-gradient(45deg,#b4b6b9 0 1px,#8c8f92 1px 3px),#a0a3a6" }}
    >
      <div className="rounded-[6px] bg-[linear-gradient(#2a2a2a,#0b0b0b)] px-6 py-2.5 shadow-[0_0_0_3px_#c9cbce,0_0_0_4px_#555,0_3px_6px_rgba(0,0,0,.5)]">
        <span className="text-3xl font-black italic tracking-tight text-[#f0f0f0]">{name}</span>
      </div>
      {eq}
    </div>
  );
}

/** A 1–6 rotary selector with the numbers printed around its top, like the Direct Box Tone knob. */
function StepKnob({ pos, steps = 6 }: { pos?: number; steps?: number }) {
  const c = 32;
  const at = (i: number) => -70 + (140 * i) / (steps - 1);
  const [px, py] = polar(c, 13, pos ? at(pos - 1) : 0);
  return (
    <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden className={pos ? "" : "opacity-40"}>
      <path d={arc(c, 22, -80, 80)} fill="none" stroke="#2b2b2b" strokeWidth="1" />
      {Array.from({ length: steps }, (_, i) => {
        const [x, y] = polar(c, 27, at(i));
        const on = pos === i + 1;
        return (
          <g key={i}>
            {on && <circle cx={x} cy={y} r="4.5" fill="#0f2236" stroke={LIT} strokeWidth="1" />}
            <text x={x} y={y + 2.3} textAnchor="middle" fontSize="6.5" fontWeight="700" fontFamily="ui-sans-serif,system-ui" fill={on ? LIT : "#222"}>
              {i + 1}
            </text>
          </g>
        );
      })}
      <circle cx={c} cy={c + 1.5} r="17" fill="#000" opacity=".35" />
      <circle cx={c} cy={c} r="16" fill="#cfd1d4" stroke="#555" />
      <circle cx={c} cy={c} r="11" fill="#e9eaec" stroke="#999" strokeWidth=".75" />
      {pos && <line x1={c} y1={c} x2={px} y2={py} stroke="#111" strokeWidth="2.5" strokeLinecap="round" />}
    </svg>
  );
}

function DarkPush({ on, label }: { on?: boolean; label: string }) {
  const set = on !== undefined;
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[12px] font-semibold text-[#1d2328]">{label}</span>
      <div
        className={`h-[18px] w-[30px] rounded-[3px] border border-black/70 ${set ? "" : "opacity-45"}`}
        style={{ background: "linear-gradient(#d6d8db,#8f9398)", boxShadow: on ? `inset 0 0 0 1.5px ${BLUE}, 0 0 4px ${BLUE}` : "inset 0 1px 0 #fff" }}
      />
      {set ? <Reading value={on ? "on" : "off"} /> : <span className="text-[11px] italic text-[#4a4e54]">leave as is</span>}
    </div>
  );
}

/** The Direct Box page (the Direct Box button at the bottom of the plug-in). */
function DirectBoxPage({ gb, w, d }: { gb: GarageBandAmp; w: Partial<Record<GBControl, string>>; d: Partial<Record<GBControl, number>> }) {
  const di = gb.di ?? {};
  return (
    <div className="rounded-[10px] bg-[#141414] p-3 shadow-[inset_0_0_0_1px_#000,0_2px_6px_rgba(0,0,0,.6)]">
      <div className="mb-2 text-[13px] text-[#c9cbce]">
        Click <b className="text-white">Direct Box</b> at the bottom of Bass Amp Designer to see this page.
      </div>
      <div
        className="relative flex items-center justify-between rounded-[6px] px-16 py-5 shadow-[inset_0_1px_0_#fff,0_3px_6px_rgba(0,0,0,.5)]"
        style={{ background: `${BRUSHED},linear-gradient(#d4d6d9,#9fa3a8)` }}
      >
        <Screw className="left-3 top-3" />
        <Screw className="bottom-3 left-3" />
        <Screw className="right-3 top-3" />
        <Screw className="bottom-3 right-3" />
        <div className="flex items-end gap-6">
          <div className="flex flex-col items-center gap-0.5" title={w.diBoost}>
            <span className="text-[12px] font-semibold uppercase tracking-wide text-[#1d2328]">boost</span>
            <GBKnob knob={di.boost} tick="#333" />
            <Reading value={tenLabel(di.boost)} src={d.diBoost} />
          </div>
          <div title={w.diHfCut}>
            <DarkPush on={di.hfCut} label="HF Cut" />
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-[70px] w-[150px] items-center justify-center rounded-[50%] bg-[radial-gradient(#2a2a2a,#0c0c0c)] shadow-[0_0_0_4px_#bfc2c6,0_0_0_5px_#555]">
            <span className="font-serif text-3xl font-bold text-[#c9cbce]">DI</span>
          </div>
          <span className="font-serif text-[12px] font-semibold uppercase tracking-[0.2em] text-[#1d2328]">direct box</span>
        </div>
        <div className="flex items-end gap-6" title={w.diTone}>
          <div title={w.diTone}>
            <DarkPush on={di.toneOn} label="On" />
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-[#1d2328]">tone · shape</span>
            <StepKnob pos={di.tone} />
            <Reading value={di.tone ? `${di.tone}` : "—"} src={d.diTone} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Select({ label, value, src, why }: { label: string; value?: string; src?: number; why?: string }) {
  return (
    <div className="flex items-center gap-1.5" title={why}>
      <span className="text-[13px] text-[#8a8d92]">{label}:</span>
      <span className={`rounded-[4px] px-2.5 py-1 text-[13px] ${src ? "bg-[#0e3b22] font-medium text-[#b6f5c9] ring-1 ring-[#3fcf7a]" : value ? "bg-[#3a3b3e] font-medium text-white" : "bg-[#3a3b3e] text-[#8a8d92]"}`}>
        {value ?? "—"}
        {src && <span className="ml-1 text-[11px] text-[#7ee2a3]">✓[{src}]</span>}
      </span>
    </div>
  );
}

function Blend({ di }: { di?: number }) {
  const set = di !== undefined;
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center gap-2">
        <span className={`rounded-[4px] px-3 py-1 text-[13px] ${set && di! < 100 ? "bg-[#2c62b8] text-white" : "bg-[#3a3b3e] text-[#c9cbce]"}`}>Amp</span>
        <div className={`relative h-1 w-32 rounded bg-[#555] ${set ? "" : "opacity-40"}`}>
          {set && <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/50 bg-[#d8d8d8]" style={{ left: `${di}%` }} />}
        </div>
        <span className={`rounded-[4px] px-3 py-1 text-[13px] ${set && di! > 0 ? "bg-[#2c62b8] text-white" : "bg-[#3a3b3e] text-[#c9cbce]"}`}>Direct Box</span>
      </div>
      <span className="font-mono text-[12px] text-[#bfe9ff]">{set ? `${100 - di!}% amp · ${di}% DI` : "—"}</span>
    </div>
  );
}

const WHY_LABELS: [GBControl, string][] = [
  ["amp", "Amp / cabinet"], ["cabinet", "Cabinet"], ["mic", "Mic"], ["channel", "Channel"], ["bright", "Bright"],
  ["gain", "Gain"], ["eq", "EQ"], ["bass", "Bass"], ["mid", "Mid"], ["treble", "Treble"], ["low", "Low"],
  ["midFreq", "1·2·3"], ["high", "High"], ["graphicEq", "Graphic EQ"], ["compressor", "Compressor"],
  ["comp", "Comp"], ["compGain", "Comp gain"], ["compMode", "Soft/hard"], ["master", "Master"], ["blend", "Amp / Direct Box"],
  ["diBoost", "DI boost"], ["diHfCut", "DI HF cut"], ["diTone", "DI tone"],
];

export function GarageBandAmpPanel({ gb, showWhy }: { gb: GarageBandAmp; showWhy: boolean }) {
  const w = gb.why ?? {};
  const d = gb.documented ?? {};
  const face = faceFor(gb.amp);
  const undocumentedSwitch = "No change needed: leave this switch wherever it already is. Apple doesn't document what it does, and no source for this song mentions it.";
  const eq = gb.eq;
  const cmp = gb.compressor;
  const bool = (v?: boolean, on = "on", off = "off") => (v === undefined ? "—" : v ? on : off);
  const notes = WHY_LABELS.filter(([k]) => w[k]);
  const allDi = gb.directBox === 100;
  const showDi = (gb.directBox ?? 0) > 0 || !!gb.di;
  const frame = {
    classic: "bg-[#141414]",
    flip: "bg-[repeating-linear-gradient(45deg,#1d1d1d_0_2px,#121212_2px_4px)]",
    modern: "bg-[#0d0d0e] shadow-[inset_0_0_0_2px_#2a2a2a]",
  }[face.kind];

  const head = (
    <div className={`overflow-hidden rounded-[10px] p-3 shadow-[inset_0_0_0_1px_#000,0_2px_6px_rgba(0,0,0,.6)] ${frame}`}>
      <div className="overflow-hidden rounded-[4px]">
        <Upper amp={gb.amp} eq={gb.graphicEq?.on ? <GraphicEq eq={gb.graphicEq} why={w.graphicEq} /> : undefined} />

        <div style={face.plate} className={face.kind === "modern" ? "m-3 rounded-[6px] shadow-[inset_0_0_0_1px_#3a3a3c]" : ""}>
          {/* Switch row */}
          <div className={`grid grid-cols-[repeat(6,auto)] items-start justify-between gap-6 px-10 py-2.5 ${face.kind === "classic" ? "border-y border-black/60" : ""}`}>
            <SwitchCell label="bright" c="bright" segments={2} lit={gb.bright === undefined ? undefined : gb.bright ? 1 : 0} state={bool(gb.bright)} why={w.bright} src={d.bright} />
            <SwitchCell label="low" c="low" segments={2} lit={eq?.low === undefined ? undefined : eq.low ? 1 : 0} state={bool(eq?.low)} why={w.low ?? undocumentedSwitch} src={d.low} />
            <SwitchCell label="1 · 2 · 3" c="midFreq" segments={3} lit={eq?.midFreq ? eq.midFreq - 1 : undefined} state={eq?.midFreq ? `${eq.midFreq}` : "—"} why={w.midFreq} src={d.midFreq} />
            <SwitchCell label="high" c="high" segments={2} lit={eq?.high === undefined ? undefined : eq.high ? 1 : 0} state={bool(eq?.high)} why={w.high ?? undocumentedSwitch} src={d.high} />
            <SwitchCell label="soft / hard" c="compMode" segments={2} lit={cmp?.mode ? (cmp.mode === "hard" ? 1 : 0) : undefined} state={cmp?.mode ?? "—"} why={w.compMode} src={d.compMode} />
            <EqButton on={gb.graphicEq?.on} why={w.graphicEq} />
          </div>

          {/* Control row */}
          <div className="flex items-stretch justify-between gap-3 px-4 pb-3 pt-5">
            <div className="flex items-center px-2" title={w.channel}>
              <BatToggle up={gb.channel ? gb.channel === "I" : undefined} top="I" bottom="II" />
            </div>
            <Group title="Gain">
              <KnobCell label="gain" knob={gb.gain} why={w.gain} src={d.gain} />
            </Group>
            <Group title="EQ" className="flex-1">
              <div className="relative self-center pr-1" title={w.eq}>
                <BatToggle up={eq ? eq.on : undefined} top="on" bottom="off" />
                <Led on={eq?.on} color={BLUE} />
              </div>
              <KnobCell label="bass" knob={eq?.bass} why={w.bass} src={d.bass} />
              <KnobCell label="mid" knob={eq?.mid} why={w.mid} src={d.mid} />
              <KnobCell label="treble" knob={eq?.treble} why={w.treble} src={d.treble} />
            </Group>
            <Group title="Compressor" className="flex-1">
              <div className="relative self-center pr-1" title={w.compressor}>
                <BatToggle up={cmp ? cmp.on : undefined} top="on" bottom="off" />
                <Led on={cmp?.on} color="#3fcf7a" />
              </div>
              <KnobCell label="comp" knob={cmp?.comp} why={w.comp} src={d.comp} />
              <KnobCell label="gain" knob={cmp?.gain} why={w.compGain} src={d.compGain} />
            </Group>
            <Group title="Master">
              <KnobCell label="master" knob={gb.master} why={w.master} src={d.master} />
            </Group>
          </div>
        </div>

        {face.kind === "flip" && <div className="h-3 bg-[repeating-conic-gradient(#2a2a2a_0_25%,#1a1a1a_0_50%)] [background-size:6px_6px]" />}
      </div>
    </div>
  );

  return (
    <FaceCtx.Provider value={face}>
      <div className="overflow-x-auto rounded-xl">
        <div className="flex min-w-[1000px] flex-col gap-3 rounded-xl bg-[#262628] p-4 text-[#e9e9ea] shadow-lg">
          {allDi && <DirectBoxPage gb={gb} w={w} d={d} />}
          {allDi ? (
            <div className="relative">
              <div className="opacity-40">{head}</div>
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[4px] bg-[#0f2236] px-3 py-1.5 text-[13px] font-semibold text-[#bfe9ff]">
                Direct Box only: the amp page doesn't change the sound
              </span>
            </div>
          ) : (
            head
          )}
          {showDi && !allDi && <DirectBoxPage gb={gb} w={w} d={d} />}

          {/* Bottom bar */}
          <div className="flex items-center justify-between gap-4 rounded-lg bg-[#1c1c1e] px-4 py-2.5 shadow-[inset_0_0_0_1px_#333]">
            <Select label="Model" value={modelName(gb)} />
            <Select label="Amp" value={menuName(gb.amp)} src={d.amp} why={w.amp} />
            <Select label="Cabinet" value={menuName(gb.cabinet)} src={d.cabinet} why={w.cabinet} />
            <Blend di={gb.directBox} />
            <Select label="Mic" value={gb.mic} src={d.mic} why={w.mic} />
          </div>
          <div className="text-center text-lg text-[#e9e9ea]">Bass Amp Designer</div>

          {showWhy && notes.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 border-t border-white/10 pt-3 text-[13px]">
              {notes.map(([k, label]) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-32 shrink-0 font-medium text-[#bfe9ff]">{label}</dt>
                  <dd className="text-[#c9cbce]">{w[k]}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </FaceCtx.Provider>
  );
}
