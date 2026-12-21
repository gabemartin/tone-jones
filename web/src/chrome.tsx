import type { ReactNode } from "react";
import { HeadstockMark } from "@/themes/HeadstockMark";
import { PixelIcon } from "@/components/PixelIcon";
import { AgentBriefButton } from "@/components/AgentBrief";
import { STATIC } from "./mode";
import { ColorModeButton, PrefsBar, ThemeSelect, type Prefs } from "./prefs";

export type Page = "library" | "song" | "canvas";

const PAGE_LINE: Record<Page, string> = {
  library: "Tone library - every saved tone, with the instrument and the settings to dial it in",
  song: "Setup sheet - instrument, interface and amp, step by step",
  canvas: "Canvas - fixtures from disk, no API calls",
};

export function AppChrome({
  prefs,
  set,
  page,
  children,
}: {
  prefs: Prefs;
  set: (p: Partial<Prefs>) => void;
  page: Page;
  children: ReactNode;
}) {
  return (
    <div className="tj-app">
      <header className="tj-masthead">
        <div className="tj-shell tj-masthead-inner">
          <a className="tj-wordmark" href="#/">
            <HeadstockMark />
            <span className="tj-wordmark-text">
              <span className="tj-wordmark-title">Tone Jones</span>
              <span className="tj-wordmark-sub">a.k.a. the good tone provider</span>
            </span>
          </a>
          <span className="tj-masthead-right">
            <span className="tj-appearance">
              <ThemeSelect prefs={prefs} set={set} />
              <ColorModeButton prefs={prefs} set={set} />
            </span>
          </span>
        </div>
      </header>

      <nav className="tj-nav" aria-label="Pages and display">
        <div className="tj-shell tj-nav-inner">
          <div className="tj-nav-group">
            <a className="tj-nav-btn" href="#/" aria-current={page !== "canvas" ? "page" : undefined}>
              <span className="tj-nav-ico"><PixelIcon name="note" /></span>
              <span>Library</span>
            </a>
            {!STATIC && (
              <a className="tj-nav-btn" href="#/canvas" aria-current={page === "canvas" ? "page" : undefined}>
                <span className="tj-nav-ico"><PixelIcon name="pin" /></span>
                <span>Canvas</span>
              </a>
            )}
            <a className="tj-nav-btn" href={`${import.meta.env.BASE_URL}stem-player.html`}>
              <span className="tj-nav-ico"><PixelIcon name="jack" /></span>
              <span>Player</span>
            </a>
            <AgentBriefButton />
          </div>
          <span className="tj-nav-sep" aria-hidden="true" />
          <PrefsBar prefs={prefs} set={set} />
        </div>
        <div className="tj-shell tj-subbar">
          <p className="tj-subbar-line">{PAGE_LINE[page]}</p>
        </div>
      </nav>

      <main className="tj-shell tj-main">{children}</main>

      <footer className="tj-footer">
        <div className="tj-shell">
          {STATIC
            ? "A read-only copy of the saved tones. Looking up songs, My gear, Refresh and the Canvas run in the local app. Settings with a green check cite a source; everything else is a starting point to adjust by ear."
            : <>Tone Jones keeps every result and image in <code>.cache/</code> on this computer. Settings with a green check cite a source; everything else is a starting point to adjust by ear.</>}
        </div>
      </footer>
    </div>
  );
}
