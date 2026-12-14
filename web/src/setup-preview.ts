import type { ControlSetting, ToneResult } from "../../shared/types";
import { layoutFor, layoutForControls, type InstrumentLayout } from "../../shared/instruments";
import { instrumentView, partOf, PARTS } from "../../shared/parts";
import { formatKnob } from "../../shared/knob";
import { plateTitle } from "@/components/ControlPlate";

const PREVIEW_CONTROLS = 4;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

export type SetupPreview = {
  /** The best instrument's short name, e.g. "Precision Bass · P/J" or "Squier Telecaster". */
  instrument: string;
  full: string;
  controls: { name: string; value: string }[];
  extra: number;
};

function shortName(name: string) {
  const raw = name.replace(/^\d+\.\s*/, "").trim();
  return raw.split(/[:(]/)[0]?.trim() || raw;
}

function reading(control: ControlSetting, layout?: InstrumentLayout) {
  if (control.position != null) {
    const labels = layout?.controls.find((item) => norm(item.name) === norm(control.control))?.labels;
    return labels?.[control.position - 1] ?? `Position ${control.position}`;
  }
  if (control.knob) return formatKnob(control.knob).primary;
  const value = control.value?.trim();
  return value && value !== "—" ? value : null;
}

/** The best instrument and settings a saved row can show without opening the setup sheet. */
export function setupPreview(tone: ToneResult): SetupPreview | null {
  const view = instrumentView(tone);
  const family = PARTS[partOf(tone)].family;
  const settings = view.instruments[0];
  const layout = settings
    ? layoutForControls(settings.name, settings.controls.map((control) => control.control), family)
    : layoutFor(view.best, family);
  const full = settings ? plateTitle(settings, family) : view.best.replace(/^\d+\.\s*/, "").trim();
  const cut = shortName(full);
  if (!cut) return null;
  const instrument = layout && !norm(cut).includes(norm(layout.label)) ? `${cut} · ${layout.label}` : cut;
  const controls = (settings?.controls ?? [])
    .map((control) => {
      const value = reading(control, layout);
      return value ? { name: control.control, value } : null;
    })
    .filter((control): control is { name: string; value: string } => control !== null);

  return {
    instrument,
    full,
    controls: controls.slice(0, PREVIEW_CONTROLS),
    extra: Math.max(0, controls.length - PREVIEW_CONTROLS),
  };
}

/** Count documented vs total settings, so it's clear at a glance how much is a guess. */
export function provenance(tone: ToneResult) {
  const view = instrumentView(tone);
  const marks: (number | undefined)[] = [
    view.bestSource,
    ...view.instruments.flatMap((b) => b.controls.map((c) => c.source)),
    ...(tone.quickDial ?? []).map((r) => r.source),
    ...(tone.altAmp?.rows ?? []).map((r) => r.source),
    ...(tone.pedalboard ?? []).flatMap((p) => [p.source, ...(p.controls ?? []).map((c) => c.source)]),
  ];
  // Amp plug-ins mark what they set in `why` and what a source states in `documented`.
  const amps = [tone.garageband, tone.ampDesigner].filter((a) => a && typeof a === "object");
  const set = amps.reduce((n, a) => n + Object.keys(a!.why ?? {}).length, 0);
  const doc = amps.reduce((n, a) => n + Object.keys(a!.documented ?? {}).length, 0);
  return { documented: marks.filter(Boolean).length + doc, total: marks.length + set };
}

/** "0001", the way K10k numbered issues. */
export const toneNumber = (n: number) => String(n).padStart(4, "0");

/** Short tuning text for tags; null when the tuning is unverified or missing. */
/** The tuning label without the legacy "Unverified:" prefix. Its source (if any) is tone.tuningSource. */
export function tuningLabel(tone: ToneResult): string | null {
  const label = tone.tuning?.replace(/^unverified:\s*/i, "").trim();
  // Tags are uppercased by CSS, so an ASCII "Eb" would read as "EB".
  return label?.replace(/\b([A-G])b\b/g, "$1♭").replace(/\b([A-G])#/g, "$1♯") || null;
}

/** Where tuners name a pitch differently from tabs: sharps, except E♭ and B♭. */
const TUNER_NAME: Record<string, string> = { "D♭": "C♯", "D♯": "E♭", "G♭": "F♯", "A♭": "G♯", "A♯": "B♭" };

export type TuningString = { note: string; tuner?: string };

/** "Half-step down (Eb Ab Db Gb)" as its name plus each string, low to high. Strings is empty when the label lists no notes. */
export function tuningParts(tone: ToneResult): { name: string; strings: TuningString[] } | null {
  const label = tuningLabel(tone);
  if (!label) return null;
  const match = label.match(/^(.*?)\s*\(([^)]*)\)$/);
  const notes = match?.[2].match(/[A-G][b#♭♯]?/g);
  if (!match || !notes || match[2].replace(/[A-G][b#♭♯]?|[\s,]/g, "")) return { name: label, strings: [] };
  const strings = notes.map((raw) => {
    const note = raw.replace(/[b♭]$/, "♭").replace(/[#♯]$/, "♯");
    return { note, tuner: TUNER_NAME[note] };
  });
  return { name: match[1] || strings.map((s) => s.note).join(" "), strings };
}

export function shortDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}
