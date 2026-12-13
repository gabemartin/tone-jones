import { useEffect, useState } from "react";
import type { KnobStyle } from "@/components/ToneCard";
import { PixelIcon } from "@/components/PixelIcon";

export const THEMES = [
  { id: "kaliber", label: "Kaliber 10000" },
  { id: "signal-index", label: "Signal Index" },
  { id: "studio", label: "Studio" },
  { id: "heavy-metal", label: "Heavy Metal" },
  { id: "skeuomorphism", label: "Skeuomorphism" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export type Prefs = { dark: boolean; knobStyle: KnobStyle; showWhy: boolean; theme: ThemeId };

const KEY = "tone-jones:prefs";
const DEFAULTS: Prefs = { dark: false, knobStyle: "range", showWhy: false, theme: "kaliber" };

function isTheme(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>;
    return {
      ...DEFAULTS,
      dark: typeof raw.dark === "boolean" ? raw.dark : DEFAULTS.dark,
      knobStyle: raw.knobStyle === "dial" || raw.knobStyle === "range" ? raw.knobStyle : DEFAULTS.knobStyle,
      showWhy: typeof raw.showWhy === "boolean" ? raw.showWhy : DEFAULTS.showWhy,
      theme: isTheme(raw.theme) ? raw.theme : DEFAULTS.theme,
    };
  } catch {
    return DEFAULTS;
  }
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(load);
  // Theme and color mode live on <html> so the page background and dialogs follow both.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", prefs.dark);
    document.documentElement.dataset.theme = prefs.theme;
  }, [prefs.dark, prefs.theme]);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* storage unavailable */ }
  }, [prefs]);
  return [prefs, (p: Partial<Prefs>) => setPrefs((cur) => ({ ...cur, ...p }))] as const;
}

/** Toggle buttons for knob style, explanations and color mode. Styled by the theme as nav buttons. */
export function PrefsBar({ prefs, set }: { prefs: Prefs; set: (p: Partial<Prefs>) => void }) {
  return (
    <div className="tj-prefs" role="group" aria-label="Display">
      <button type="button" className="tj-nav-btn" aria-pressed={prefs.knobStyle === "dial"} onClick={() => set({ knobStyle: prefs.knobStyle === "range" ? "dial" : "range" })}>
        <span className="tj-nav-ico"><PixelIcon name="knob" /></span>
        <span>Knobs: {prefs.knobStyle === "range" ? "Range" : "Dial"}</span>
      </button>
      <button type="button" className="tj-nav-btn" aria-pressed={prefs.showWhy} onClick={() => set({ showWhy: !prefs.showWhy })}>
        <span className="tj-nav-ico"><PixelIcon name="eye" /></span>
        <span>{prefs.showWhy ? "Hide why" : "Show why"}</span>
      </button>
      <button type="button" className="tj-nav-btn" aria-pressed={prefs.dark} onClick={() => set({ dark: !prefs.dark })}>
        <span className="tj-nav-ico"><PixelIcon name={prefs.dark ? "sun" : "moon"} /></span>
        <span>{prefs.dark ? "Light" : "Dark"}</span>
      </button>
    </div>
  );
}

/** The theme dropdown, in the spot K10k kept its back-issue selector. */
export function ThemeSelect({ prefs, set }: { prefs: Prefs; set: (p: Partial<Prefs>) => void }) {
  return (
    <label className="tj-theme">
      <span className="tj-theme-label">Theme selecta</span>
      <span className="tj-theme-field">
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
