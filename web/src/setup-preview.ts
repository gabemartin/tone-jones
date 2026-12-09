import type { BassSettings, ToneResult } from "../../shared/types";
import { layoutFor, layoutForControls, type BassLayout } from "../../shared/basses";
import { formatKnob } from "../../shared/knob";
import { plateTitle } from "@/components/BassPlate";

const PREVIEW_CONTROLS = 4;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

export type SetupPreview = {
  bass: string;
  full: string;
  controls: { name: string; value: string }[];
  extra: number;
};

function shortBassName(name: string) {
  const raw = name.replace(/^\d+\.\s*/, "").trim();
  return raw.split(/[:(]/)[0]?.trim() || raw;
}

function reading(control: BassSettings["controls"][number], layout?: BassLayout) {
  if (control.position != null) {
    const labels = layout?.controls.find((item) => norm(item.name) === norm(control.control))?.labels;
    return labels?.[control.position - 1] ?? `Position ${control.position}`;
  }
  if (control.knob) return formatKnob(control.knob).primary;
  const value = control.value?.trim();
  return value && value !== "—" ? value : null;
}

/** The bass and settings a saved row can show without opening the setup sheet. */
export function setupPreview(tone: ToneResult): SetupPreview | null {
  const settings = [tone.bassSettings ?? []].flat()[0];
  const layout = settings
    ? layoutForControls(settings.bass, settings.controls.map((control) => control.control))
    : layoutFor(tone.setup?.bestBass ?? "");
  const full = settings ? plateTitle(settings) : (tone.setup?.bestBass ?? "").replace(/^\d+\.\s*/, "").trim();
  const cut = shortBassName(full);
  if (!cut) return null;
  const bass = layout && !norm(cut).includes(norm(layout.label)) ? `${cut} · ${layout.label}` : cut;
  const controls = (settings?.controls ?? [])
    .map((control) => {
      const value = reading(control, layout);
      return value ? { name: control.control, value } : null;
    })
    .filter((control): control is { name: string; value: string } => control !== null);

  return {
    bass,
    full,
    controls: controls.slice(0, PREVIEW_CONTROLS),
    extra: Math.max(0, controls.length - PREVIEW_CONTROLS),
  };
}

/** Count documented vs total settings, so it's clear at a glance how much is a guess. */
export function provenance(tone: ToneResult) {
  const marks: (number | undefined)[] = [
    tone.setup.bestBassSource,
    ...[tone.bassSettings ?? []].flat().flatMap((b) => b.controls.map((c) => c.source)),
    ...(tone.quickDial ?? []).map((r) => r.source),
    ...(tone.altAmp?.rows ?? []).map((r) => r.source),
  ];
  const gb = tone.garageband;
  const gbSet = gb ? Object.keys(gb.why ?? {}).length : 0;
  const gbDoc = gb ? Object.keys(gb.documented ?? {}).length : 0;
  return { documented: marks.filter(Boolean).length + gbDoc, total: marks.length + gbSet };
}

/** "0001", the way K10k numbered issues. */
export const toneNumber = (n: number) => String(n).padStart(4, "0");

/** Short tuning text for tags; null when the tuning is unverified or missing. */
export function verifiedTuning(tone: ToneResult): string | null {
  const label = tone.tuning?.replace(/^unverified:\s*/i, "").trim();
  return label && tone.tuningSource ? label : null;
}

export function shortDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}
