import { useId, type ReactNode } from "react";
import { GB_EQ_BANDS, type GarageBandAmp, type GBControl } from "../../../shared/types";
import { SWEEP, knobRange, type Knob } from "../../../shared/knob";
import { toTen } from "../../../shared/garageband";

/**
 * A read-only replica of GarageBand's Bass Amp Designer faceplate. Every control sits where it
 * does in the plug-in; the recommended value is shown on the control and printed beneath it.
 * Controls with no recommendation are dimmed and read "—" (leave them at the preset).
 */

const BLUE = "#3f93dc";
const LIT = "#8fdcff";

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

export function GBKnob({ knob, size = 62, tick = BLUE }: { knob?: Knob; size?: number; tick?: string }) {
  const id = useId();
  const c = 32;
  const { t0, t1 } = knob ? knobRange(knob) : { t0: 0.5, t1: 0.5 };
  const a0 = angle(t0);
  const a1 = Math.max(angle(t1), a0 + 2);
  const mid = (angle(t0) + angle(t1)) / 2;
  const [px, py] = polar(c, 13, mid);
  const [qx, qy] = polar(c, 5, mid);
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={knob ? "" : "opacity-40"}>
      <defs>
        <radialGradient id={`${id}b`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#5a5a5a" />
          <stop offset="1" stopColor="#0d0d0d" />
        </radialGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2f2f2" />
          <stop offset="1" stopColor="#9a9a9a" />
        </linearGradient>
      </defs>
      {Array.from({ length: 11 }, (_, i) => {
        const a = angle(i / 10);
        const [x0, y0] = polar(c, 25, a);
        const [x1, y1] = polar(c, 29, a);
        return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={tick} strokeWidth="2" strokeLinecap="round" />;
      })}
      {knob && <path d={arc(c, 29.5, a0, a1)} fill="none" stroke={LIT} strokeWidth="4.5" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 3px ${LIT})` }} />}
      <circle cx={c} cy={c + 1.5} r="21" fill="#000" opacity=".45" />
      <circle cx={c} cy={c} r="20" fill={`url(#${id}b)`} stroke="#000" strokeWidth="1" />
      <circle cx={c} cy={c} r="14" fill={`url(#${id}c)`} stroke="#555" strokeWidth=".75" />
      <line x1={qx} y1={qy} x2={px} y2={py} stroke="#111" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Small chrome bat toggle with labels above/below, like the on/off and I/II switches. */
function BatToggle({ up, top, bottom }: { up?: boolean; top: string; bottom: string }) {
  const set = up !== undefined;
  const lab = (on: boolean) => `text-[11px] leading-none ${set && on ? "font-semibold text-[#0b2a4a]" : "text-[#4b4f55]"}`;
  return (
    <div className={`flex flex-col items-center gap-1 ${set ? "" : "opacity-45"}`}>
      <span className={lab(!!up)}>{top}</span>
      <svg viewBox="0 0 24 30" width="22" height="28" aria-hidden>
        <circle cx="12" cy="15" r="9" fill="#d7d9dc" stroke="#6b6e72" />
        <circle cx="12" cy="15" r="5" fill="#2b2b2b" />
        <rect x="9.5" y={set ? (up ? 2 : 15) : 9} width="5" height={set ? 13 : 12} rx="2.5" fill="#111" />
      </svg>
      <span className={lab(set && !up)}>{bottom}</span>
    </div>
  );
}

/** Rectangular rocker from the switch strip; `lit` picks the active segment. */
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

function SwitchCell({ label, state, segments, lit, c, why, src }: { label: string; state: string; segments: number; lit?: number; c: GBControl; why?: string; src?: number }) {
  return (
    <div className="flex flex-col items-center gap-1" title={why}>
      <span className="text-[12px] text-[#2b2e33]">{label}</span>
      <Rocker segments={segments} lit={lit} />
      {lit === undefined ? (
        <span className="rounded px-1.5 py-0.5 text-[11px] italic text-[#4a4e54]">leave as is</span>
      ) : (
        <Reading value={state} c={c} src={src} />
      )}
    </div>
  );
}

export function Reading({ value, src }: { value: string; c?: GBControl; src?: number }) {
  const unset = value === "—";
  const cls = unset ? "text-[#6b6f75]" : src ? "bg-[#0e3b22] text-[#b6f5c9] ring-1 ring-[#3fcf7a]" : "bg-[#0f2236] text-[#bfe9ff]";
  return (
    <span
      title={src ? `Documented: source [${src}]` : unset ? "No setting: leave at the preset" : "Inferred: a starting point, adjust by ear"}
      className={`rounded-[3px] px-1.5 py-px font-mono text-[12px] font-semibold leading-tight ${cls}`}
    >
      {value}
      {src && <span className="ml-1 text-[10px] text-[#7ee2a3]">✓[{src}]</span>}
    </span>
  );
}

function KnobCell({ label, knob, why, src }: { label: string; knob?: Knob; why?: string; src?: number }) {
  return (
    <div className="flex flex-col items-center gap-0.5" title={why}>
      <GBKnob knob={knob} />
      <span className="text-[12px] text-[#2b2e33]">{label}</span>
      <Reading value={tenLabel(knob)} src={src} />
    </div>
  );
}

/** Blue outlined group with its title sitting on the border, as on the plug-in. */
function Group({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`relative rounded-[3px] border-2 px-3 pb-2 pt-4 ${className}`} style={{ borderColor: BLUE }}>
      <span className="absolute -top-[9px] left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#c5c8cc] px-1.5 text-[12px] font-medium uppercase leading-none tracking-wide text-[#2b2e33]">
        {title}
      </span>
      <div className="flex items-end justify-center gap-3">{children}</div>
    </div>
  );
}

function GraphicEq({ eq, why }: { eq: GarageBandAmp["graphicEq"]; why?: string }) {
  const on = !!eq?.on;
  const bands = eq?.bands ?? [];
  const pos = (db: number) => 50 - (Math.max(-12, Math.min(12, db)) / 12) * 42; // % from top
  return (
    <div
      title={why}
      className="flex gap-4 rounded-[3px] border-2 p-3 pr-4"
      style={{ borderColor: BLUE, background: "linear-gradient(#d9dcdf,#b9bdc2)" }}
    >
      <div className="flex flex-col items-center justify-between py-1">
        <BatToggle up={eq ? on : undefined} top="on" bottom="off" />
        <BatToggle up={eq?.position ? eq.position === "pre" : undefined} top="pre" bottom="post" />
      </div>
      <div className={`relative flex gap-2.5 ${on ? "" : eq ? "opacity-60 grayscale" : "opacity-35"}`}>
        {eq && !on && (
          <span className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-[3px] bg-[#0f2236] px-2 py-0.5 font-mono text-[12px] font-semibold text-[#bfe9ff]">
            EQ off
          </span>
        )}
        {GB_EQ_BANDS.map((hz, i) => {
          const db = bands[i] ?? 0;
          return (
            <div key={hz} className="flex flex-col items-center gap-1">
              <span className="h-4 font-mono text-[11px] font-semibold text-[#0b2a4a]">{on && bands[i] !== undefined ? (db > 0 ? `+${db}` : `${db}`) : ""}</span>
              <div className="relative h-[104px] w-6">
                <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 rounded bg-[#26282b]" />
                <div className="absolute inset-x-0 top-1/2 h-px" style={{ background: BLUE }} />
                <div
                  className="absolute left-0 h-[14px] w-6 -translate-y-1/2 rounded-[2px] border border-black/60"
                  style={{ top: `${pos(db)}%`, background: "linear-gradient(#3a3a3a,#111 45%,#555 50%,#111 55%,#2a2a2a)" }}
                />
              </div>
              <span className="text-[11px] text-[#2b2e33]">{hz}</span>
            </div>
          );
        })}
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
];

export function GarageBandAmpPanel({ gb, showWhy }: { gb: GarageBandAmp; showWhy: boolean }) {
  const w = gb.why ?? {};
  const d = gb.documented ?? {};
  const undocumentedSwitch = "No change needed: leave this switch wherever it already is. Apple doesn't document what it does, and no source for this song mentions it.";
  const eq = gb.eq;
  const cmp = gb.compressor;
  const bool = (v?: boolean, on = "on", off = "off") => (v === undefined ? "—" : v ? on : off);
  const brushed = {
    background:
      "repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 1px,transparent 1px 3px),linear-gradient(#d3d6da,#b4b8bd)",
  };
  const notes = WHY_LABELS.filter(([k]) => w[k]);

  return (
    <div className="overflow-x-auto rounded-xl">
      <div className="min-w-[1000px] rounded-xl bg-[#262628] p-4 text-[#e9e9ea] shadow-lg">
        {/* Amp head */}
        <div className="rounded-[10px] bg-[#141414] p-3 shadow-[inset_0_0_0_1px_#000,0_2px_6px_rgba(0,0,0,.6)]">
          {/* Grille with graphic EQ */}
          <div
            className="flex items-center justify-between gap-6 rounded-t-[4px] px-8 py-5"
            style={{ background: "repeating-linear-gradient(45deg,#3b3b3b 0 1px,#262626 1px 3px),#2a2a2a" }}
          >
            <div className="rounded-[6px] bg-[#0c0c0c] px-6 py-3 shadow-[inset_0_0_0_2px_#777,inset_0_0_0_4px_#111]">
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#9a9a9a]">Bass Amp Designer</div>
              <div className="text-2xl font-bold italic tracking-tight text-[#eaeaea]">{gb.amp ?? "Amp not set"}</div>
            </div>
            <GraphicEq eq={gb.graphicEq} why={w.graphicEq} />
          </div>

          {/* Switch strip */}
          <div className="grid grid-cols-[repeat(5,auto)] items-start justify-between gap-6 border-y border-black/60 px-10 py-2.5" style={brushed}>
            <SwitchCell label="bright" c="bright" segments={2} lit={gb.bright === undefined ? undefined : gb.bright ? 1 : 0} state={bool(gb.bright)} why={w.bright} src={d.bright} />
            <SwitchCell label="low" c="low" segments={2} lit={eq?.low === undefined ? undefined : eq.low ? 1 : 0} state={bool(eq?.low)} why={w.low ?? undocumentedSwitch} src={d.low} />
            <SwitchCell label="1 · 2 · 3" c="midFreq" segments={3} lit={eq?.midFreq ? eq.midFreq - 1 : undefined} state={eq?.midFreq ? `${eq.midFreq}` : "—"} why={w.midFreq} src={d.midFreq} />
            <SwitchCell label="high" c="high" segments={2} lit={eq?.high === undefined ? undefined : eq.high ? 1 : 0} state={bool(eq?.high)} why={w.high ?? undocumentedSwitch} src={d.high} />
            <SwitchCell label="soft / hard" c="compMode" segments={2} lit={cmp?.mode ? (cmp.mode === "hard" ? 1 : 0) : undefined} state={cmp?.mode ?? "—"} why={w.compMode} src={d.compMode} />
          </div>

          {/* Control strip */}
          <div className="flex items-stretch justify-between gap-3 rounded-b-[4px] px-4 pb-3 pt-5" style={brushed}>
            <div className="flex items-center px-2" title={w.channel}>
              <BatToggle up={gb.channel ? gb.channel === "I" : undefined} top="I" bottom="II" />
            </div>
            <Group title="Gain">
              <KnobCell label="gain" knob={gb.gain} why={w.gain} src={d.gain} />
            </Group>
            <Group title="EQ" className="flex-1">
              <div className="self-center pr-1" title={w.eq}>
                <BatToggle up={eq ? eq.on : undefined} top="on" bottom="off" />
              </div>
              <KnobCell label="bass" knob={eq?.bass} why={w.bass} src={d.bass} />
              <KnobCell label="mid" knob={eq?.mid} why={w.mid} src={d.mid} />
              <KnobCell label="treble" knob={eq?.treble} why={w.treble} src={d.treble} />
            </Group>
            <Group title="Compressor" className="flex-1">
              <div className="self-center pr-1" title={w.compressor}>
                <BatToggle up={cmp ? cmp.on : undefined} top="on" bottom="off" />
              </div>
              <KnobCell label="comp" knob={cmp?.comp} why={w.comp} src={d.comp} />
              <KnobCell label="gain" knob={cmp?.gain} why={w.compGain} src={d.compGain} />
            </Group>
            <Group title="Master">
              <KnobCell label="master" knob={gb.master} why={w.master} src={d.master} />
            </Group>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-3 flex items-center justify-between gap-4 rounded-lg bg-[#1c1c1e] px-4 py-2.5 shadow-[inset_0_0_0_1px_#333]">
          <Select label="Model" value="Customized" />
          <Select label="Amp" value={gb.amp} src={d.amp} why={w.amp} />
          <Select label="Cabinet" value={gb.cabinet} src={d.cabinet} why={w.cabinet} />
          <Blend di={gb.directBox} />
          <Select label="Mic" value={gb.mic} src={d.mic} why={w.mic} />
        </div>
        <div className="mt-2 text-center text-lg text-[#e9e9ea]">Bass Amp Designer</div>

        {showWhy && notes.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 border-t border-white/10 pt-3 text-[13px]">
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
  );
}
