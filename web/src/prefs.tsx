import { useEffect, useState } from "react";
import type { KnobStyle } from "@/components/ToneCard";
import { PixelIcon } from "@/components/PixelIcon";

export const THEMES = [
  { id: "kaliber", label: "Kaliber 10000" },
  { id: "signal-index", label: "Signal Index" },
  { id: "studio", label: "Studio" },
  { id: "heavy-metal", label: "Heavy Metal" },
  // Id stays skeuomorphism. The menu item is "default"; the closed control shows selectedLabel.
  { id: "skeuomorphism", label: "default", selectedLabel: "Theme" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
/** How amp plug-ins with a drawn faceplate show: the faceplate, or a plain list of settings. */
export type AmpView = "graphic" | "list";
/** tableView: every setting on the tone sheet as a plain table instead of knobs. */
export type Prefs = { dark: boolean; knobStyle: KnobStyle; showWhy: boolean; theme: ThemeId; ampView: AmpView; tableView: boolean };
export type SetPrefs = (p: Partial<Prefs>) => void;

const KEY = "tone-jones:prefs";
/** Bump when the default theme changes, so a saved copy of the old default is replaced once. */
const REV = 5;
const DEFAULTS: Prefs = { dark: false, knobStyle: "range", showWhy: false, theme: "skeuomorphism", ampView: "graphic", tableView: false };

function isTheme(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

type StoredPrefs = Partial<Prefs> & { rev?: number };

function readStored(): StoredPrefs {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as StoredPrefs;
  } catch {
    return {};
  }
}

function fromStored(raw: StoredPrefs): Prefs {
  const rev = typeof raw.rev === "number" ? raw.rev : 0;
  return {
    ...DEFAULTS,
    dark: typeof raw.dark === "boolean" ? raw.dark : DEFAULTS.dark,
    knobStyle: raw.knobStyle === "dial" || raw.knobStyle === "range" ? raw.knobStyle : DEFAULTS.knobStyle,
    showWhy: typeof raw.showWhy === "boolean" ? raw.showWhy : DEFAULTS.showWhy,
    tableView: typeof raw.tableView === "boolean" ? raw.tableView : DEFAULTS.tableView,
    ampView: raw.ampView === "list" || raw.ampView === "graphic" ? raw.ampView : DEFAULTS.ampView,
    theme: rev >= REV && isTheme(raw.theme) ? raw.theme : DEFAULTS.theme,
  };
}

/** Runs as soon as this module loads, before a stale tab can write the old theme back. */
function migrateStored() {
  try {
    const raw = readStored();
    const rev = typeof raw.rev === "number" ? raw.rev : 0;
    if (rev >= REV) return;
    localStorage.setItem(KEY, JSON.stringify({ ...fromStored(raw), rev: REV }));
  } catch { /* storage unavailable */ }
}
migrateStored();

/** True until the first save after this module loaded, so a hot reload adopts the migration. */
let adoptMigration = true;

function load(): Prefs {
  return fromStored(readStored());
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(load);
  // Theme and color mode live on <html> so the page background and dialogs follow both.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", prefs.dark);
    document.documentElement.dataset.theme = prefs.theme;
  }, [prefs.dark, prefs.theme]);
  useEffect(() => {
    try {
      if (adoptMigration) {
        adoptMigration = false;
        const stored = fromStored(readStored());
        if (prefs.theme !== stored.theme) {
          setPrefs((cur) => ({ ...cur, theme: stored.theme }));
          return;
        }
      }
      localStorage.setItem(KEY, JSON.stringify({ ...prefs, rev: REV }));
    } catch { /* storage unavailable */ }
  }, [prefs]);
  return [prefs, (p: Partial<Prefs>) => setPrefs((cur) => ({ ...cur, ...p }))] as const;
}

/** Toggle buttons for table view, knob style and explanations. Styled by the theme as nav buttons. */
export function PrefsBar({ prefs, set }: { prefs: Prefs; set: (p: Partial<Prefs>) => void }) {
  return (
    <div className="tj-prefs" role="group" aria-label="Display">
      <button type="button" className="tj-nav-btn" aria-pressed={prefs.tableView} onClick={() => set({ tableView: !prefs.tableView })}>
        <span className="tj-nav-ico"><PixelIcon name="list" /></span>
        <span>Table view</span>
      </button>
      <button type="button" className="tj-nav-btn" aria-pressed={prefs.knobStyle === "dial"} onClick={() => set({ knobStyle: prefs.knobStyle === "range" ? "dial" : "range" })}>
        <span className="tj-nav-ico"><PixelIcon name="knob" /></span>
        <span>Knobs: {prefs.knobStyle === "range" ? "Range" : "Dial"}</span>
      </button>
      <button type="button" className="tj-nav-btn" aria-pressed={prefs.showWhy} onClick={() => set({ showWhy: !prefs.showWhy })}>
        <span className="tj-nav-ico"><PixelIcon name="eye" /></span>
        <span>{prefs.showWhy ? "Hide why" : "Show why"}</span>
      </button>
    </div>
  );
}

/** Light/dark toggle. Sits with the theme dropdown. */
export function ColorModeButton({ prefs, set }: { prefs: Prefs; set: (p: Partial<Prefs>) => void }) {
  return (
    <button
      type="button"
      className="tj-nav-btn"
      aria-pressed={prefs.dark}
      aria-label={prefs.dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => set({ dark: !prefs.dark })}
    >
      <span className="tj-nav-ico"><PixelIcon name={prefs.dark ? "sun" : "moon"} /></span>
    </button>
  );
}

/** The theme dropdown, in the spot K10k kept its back-issue selector. */
export function ThemeSelect({ prefs, set }: { prefs: Prefs; set: (p: Partial<Prefs>) => void }) {
  const current = THEMES.find((theme) => theme.id === prefs.theme);
  const face = current && "selectedLabel" in current ? current.selectedLabel : null;
  return (
    <label className="tj-theme">
      <span className="tj-theme-field">
        {face ? <span className="tj-theme-face" aria-hidden="true">{face}</span> : null}
        <select
          className="tj-select"
          aria-label="Theme"
          value={prefs.theme}
          onChange={(e) => {
            if (isTheme(e.target.value)) set({ theme: e.target.value });
          }}
        >
          {THEMES.map((theme) => (
            <option key={theme.id} value={theme.id}>{theme.label}</option>
          ))}
        </select>
      </span>
    </label>
  );
}
