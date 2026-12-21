import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { CacheEntry, ToneRequest } from "../../shared/types";
import { toGearProfile, type Gear } from "../../shared/gear";
import { DEFAULT_SETUP } from "../../shared/default-gear";
import { DEFAULT_PART, PART_IDS, PARTS, partField, partOf, withPart, type Part } from "../../shared/parts";
import { SegmentedTabs } from "@/components/SegmentedTabs";
import { GearPanel } from "@/components/GearPanel";
import { ToneCard } from "@/components/ToneCard";
import { ContextEditor } from "@/components/ContextEditor";
import { SongTile } from "@/components/SongTile";
import { ImagePicker } from "@/components/ImagePicker";
import { Band, Module } from "@/components/Module";
import { PixelIcon } from "@/components/PixelIcon";
import { Canvas } from "./Canvas";
import { AppChrome } from "./chrome";
import { Button } from "@/components/ui/button";
import { STATIC } from "./mode";
import { usePrefs, type Prefs, type SetPrefs } from "./prefs";

function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
}

const SITE_TITLE = "Tone Jones";

/** Name the open song in the browser tab, history and bookmarks; other pages keep the site title. */
function usePageTitle(entry: CacheEntry | null) {
  const title = entry ? `${entry.request.song} by ${entry.request.artist} · ${SITE_TITLE}` : SITE_TITLE;
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = SITE_TITLE;
    };
  }, [title]);
}

/** Hash routes stay on one document, so the browser keeps the old scroll offset. */
function useScrollToTop(hash: string) {
  useLayoutEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }, [hash]);
}

export function App() {
  const hash = useHash();
  useScrollToTop(hash);
  const [prefs, set] = usePrefs();
  const canvas = hash === "#/canvas";
  const page = canvas ? "canvas" : hash.startsWith("#/song/") ? "song" : "library";
  return (
    <AppChrome prefs={prefs} set={set} page={page}>
      {canvas ? <Canvas prefs={prefs} setPrefs={set} /> : <Main prefs={prefs} setPrefs={set} hash={hash} />}
    </AppChrome>
  );
}

function Main({ prefs, setPrefs, hash }: { prefs: Prefs; setPrefs: SetPrefs; hash: string }) {
  const [song, setSong] = useState("");
  const [artist, setArtist] = useState("");
  const [context, setContext] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [contextBusy, setContextBusy] = useState(false);
  const [gear, setGear] = useState<Gear>(DEFAULT_SETUP);
  const [part, setPart] = useState<Part>(DEFAULT_PART);
  const [saved, setSaved] = useState<CacheEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerFor, setPickerFor] = useState<CacheEntry | null>(null);

  const loadSaved = (): Promise<CacheEntry[]> =>
    fetch(STATIC ? `${import.meta.env.BASE_URL}catalog/tones.json` : "/api/cache")
      .then((r) => r.json())
      .then((raw: CacheEntry[]) => {
        const list = raw.map(withPart);
        setSaved(list);
        return list;
      })
      .catch(() => {
        setSaved((cur) => cur ?? []);
        return [];
      });

  useEffect(() => {
    loadSaved();
    if (!STATIC) fetch("/api/gear").then((r) => (r.ok ? r.json() : null)).then((g: Gear | null) => g && setGear(g)).catch(() => {});
  }, []);

  /** Save My gear on the server, so the import scripts and the next visit see it too. */
  async function saveGear(next: Gear) {
    const res = await fetch("/api/gear", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Could not save gear");
    setGear(data as Gear);
  }

  // Stable catalogue numbers: the oldest saved tone is 0001.
  const numbers = useMemo(() => {
    const map = new Map<string, number>();
    [...(saved ?? [])]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .forEach((item, i) => map.set(item.key, i + 1));
    return map;
  }, [saved]);

  const hashKey = hash.startsWith("#/song/") ? decodeURIComponent(hash.slice(7)) : null;
  const entry = hashKey && saved ? saved.find((item) => item.key === hashKey) ?? null : null;
  usePageTitle(entry);

  useEffect(() => {
    if (!entry) return;
    const next = entry.request.context ?? "";
    setSong(entry.request.song);
    setArtist(entry.request.artist);
    setPart(partOf(entry.request));
    setContext(next);
    setContextOpen(next.trim().length > 0);
  }, [entry]);

  /** Swap in an updated entry from the server (e.g. a new image), stamped with its part like the list is. */
  function replace(updated: CacheEntry) {
    const next = withPart(updated);
    setSaved((cur) => (cur ?? []).map((item) => (item.key === next.key ? next : item)));
    setPickerFor(null);
  }

  /**
   * Look a tone up with the current gear and open the saved entry. Refresh does the same with the
   * entry's own song, part and context: when the gear changed since (say a guitar was added), the
   * server carries the old answer over to it.
   */
  async function lookUp(request: ToneRequest, refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...request, gear: toGearProfile(gear), ...(refresh ? { refresh: true } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      const list = await loadSaved();
      const gearJson = JSON.stringify(toGearProfile(gear));
      const p = partOf(request);
      const found = list
        .filter((item) => item.request.song === request.song && item.request.artist === request.artist && partOf(item.request) === p)
        .sort((a, b) => (JSON.stringify(b.request.gear) === gearJson ? 1 : 0) - (JSON.stringify(a.request.gear) === gearJson ? 1 : 0) || b.createdAt.localeCompare(a.createdAt))[0];
      if (found) location.hash = `#/song/${found.key}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  const run = () => lookUp({ song, artist, ...partField(part), gear: toGearProfile(gear), context });
  const refresh = (target: CacheEntry) => lookUp(target.request, true);


  async function remove(target: CacheEntry) {
    if (!confirm(`Delete "${target.request.song} — ${target.request.artist}"?`)) return;
    await fetch(`/api/cache/${encodeURIComponent(target.key)}`, { method: "DELETE" });
    if (target.key === hashKey) {
      setSong("");
      setArtist("");
      setContext("");
      setContextOpen(false);
      location.hash = "#/";
    }
    setError(null);
    loadSaved();
  }

  return (
    <>
      {hashKey ? (
        <SongPage
          prefs={prefs}
          setPrefs={setPrefs}
          saved={saved}
          entry={entry}
          number={entry ? numbers.get(entry.key) : undefined}
          loading={loading}
          error={error}
          onPickImage={setPickerFor}
          onRefresh={refresh}
          onDelete={remove}
        />
      ) : (
        <Home
          song={song}
          setSong={setSong}
          artist={artist}
          setArtist={setArtist}
          context={context}
          setContext={setContext}
          contextOpen={contextOpen}
          setContextOpen={setContextOpen}
          contextBusy={contextBusy}
          setContextBusy={setContextBusy}
          gear={gear}
          onGearChange={saveGear}
          part={part}
          setPart={setPart}
          saved={saved}
          numbers={numbers}
          showWhy={prefs.showWhy}
          loading={loading}
          error={error}
          onSubmit={run}
          onPickImage={STATIC ? undefined : setPickerFor}
          onDelete={STATIC ? undefined : remove}
        />
      )}
      {!STATIC && <ImagePicker entry={pickerFor} onClose={() => setPickerFor(null)} onSaved={replace} />}
    </>
  );
}

function Home({
  song,
  setSong,
  artist,
  setArtist,
  context,
  setContext,
  contextOpen,
  setContextOpen,
  contextBusy,
  setContextBusy,
  gear,
  onGearChange,
  part,
  setPart,
  saved,
  numbers,
  showWhy,
  loading,
  error,
  onSubmit,
  onPickImage,
  onDelete,
}: {
  song: string;
  setSong: (v: string) => void;
  artist: string;
  setArtist: (v: string) => void;
  context: string;
  setContext: (v: string) => void;
  contextOpen: boolean;
  setContextOpen: (v: boolean) => void;
  contextBusy: boolean;
  setContextBusy: (v: boolean) => void;
  gear: Gear;
  onGearChange: (g: Gear) => Promise<void>;
  part: Part;
  setPart: (p: Part) => void;
  saved: CacheEntry[] | null;
  numbers: Map<string, number>;
  showWhy: boolean;
  loading: boolean;
  error: string | null;
  onSubmit: () => void;
  onPickImage?: (entry: CacheEntry) => void;
  onDelete?: (entry: CacheEntry) => void;
}) {
  const [filter, setFilter] = useState<Part | "all">("all");
  const shown = (saved ?? []).filter((item) => filter === "all" || partOf(item.request) === filter);
  const countOf = (p: Part) => (saved ?? []).filter((item) => partOf(item.request) === p).length;
  return (
    <div className={STATIC ? "tj-cols tj-cols-single" : "tj-cols"}>
      {!STATIC && <div className="tj-col tj-col-aside" data-tone="rose">
        <Band tone="rose">Find a tone</Band>
        <form className="tj-finder" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (!contextBusy) onSubmit(); }}>
          <Module
            as="div"
            tone="rose"
            icon="search"
            title="Song and artist"
            footer={
              <>
                <span className="tj-foot-text">{contextBusy ? "Saving images…" : loading ? "Asking for the tone…" : "Uses the API once, then saves"}</span>
                <Button type="submit" data-primary="" disabled={loading || contextBusy}>
                  <PixelIcon name="search" /> {loading ? "Searching…" : "Find tone"}
                </Button>
              </>
            }
          >
            <div className="tj-label">
              <span>Part</span>
              <SegmentedTabs label="Part" value={part} onChange={setPart} options={PART_IDS.map((p) => ({ value: p, label: PARTS[p].label }))} />
            </div>
            <label className="tj-label">
              <span>Song</span>
              <input className="tj-field" value={song} onChange={(e) => setSong(e.target.value)} required />
            </label>
            <label className="tj-label">
              <span>Artist</span>
              <input className="tj-field" value={artist} onChange={(e) => setArtist(e.target.value)} required />
            </label>
          </Module>

          <details
            className="tj-module tj-details"
            data-tone="rose"
            open={contextOpen}
            onToggle={(e) => {
              const next = e.currentTarget.open;
              if (next !== contextOpen) setContextOpen(next);
            }}
          >
            <summary className="tj-module-head">
              <span className="tj-module-icon"><PixelIcon name="doc" /></span>
              <span className="tj-module-title">Expanded context</span>
              <span className="tj-module-aside tj-details-state" aria-hidden="true" />
            </summary>
            <div className="tj-module-body">
              <p className="tj-note tj-note-top">Paste liner notes, interviews, tabs or photos. The next search reads them.</p>
              <ContextEditor value={context} onChange={setContext} onPending={setContextBusy} />
            </div>
          </details>

          <details className="tj-module tj-details" data-tone="rose">
            <summary className="tj-module-head">
              <span className="tj-module-icon"><PixelIcon name="plug" /></span>
              <span className="tj-module-title">My gear</span>
              <span className="tj-module-aside tj-details-state" aria-hidden="true" />
            </summary>
            <div className="tj-module-body tj-gear">
              <GearPanel gear={gear} onChange={onGearChange} />
            </div>
          </details>
        </form>
        {error && <p role="alert" className="tj-error">{error}</p>}

        <Module tone="rose" icon="list" title="How this works" bodyClassName="tj-module-body-flush">
          <ol className="tj-sources tj-steps">
            <li><span className="tj-source-num">01</span><span>Pick a part, then type a song and artist. Open <b>My gear</b> once so the answer fits your basses, guitars and amp.</span></li>
            <li><span className="tj-source-num">02</span><span>You get the best bass or guitar for the part, every knob on it, the interface gain and GarageBand settings. Settings a source confirms get a green check.</span></li>
            <li><span className="tj-source-num">03</span><span>Results are saved here. <b>Refresh</b> on a tone asks again with your latest context.</span></li>
          </ol>
        </Module>
      </div>}

      <div className="tj-col tj-col-main" data-tone="olive">
        <Band tone="olive" aside={saved && <span className="tj-band-count">{saved.length}<span className="sr-only"> saved</span></span>}>
          Saved tones
        </Band>
        {saved === null ? (
          <div className="tj-index-list" aria-hidden="true">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="tj-module tj-skeleton" data-tone="olive" />
            ))}
          </div>
        ) : saved.length === 0 ? (
          <Module tone="olive" icon="note" title="Nothing saved yet">
            <p className="tj-lead">Search for a song on the left. The result is saved here with the instrument and the settings to play it.</p>
          </Module>
        ) : (
          <>
            <SegmentedTabs
              label="Filter saved tones by part"
              className="tj-filter"
              value={filter}
              onChange={setFilter}
              options={[{ value: "all" as const, label: "All", count: saved.length }, ...PART_IDS.map((p) => ({ value: p, label: PARTS[p].label, count: countOf(p) }))]}
            />
            {shown.length === 0 ? (
              <p className="tj-note">No {filter === "all" ? "" : `${PARTS[filter].label.toLowerCase()} `}tones saved yet.</p>
            ) : (
              <div className="tj-index-list">
                {shown.map((item) => (
                  <SongTile key={item.key} entry={item} number={numbers.get(item.key) ?? 0} showWhy={showWhy} onPickImage={onPickImage} onDelete={onDelete} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function SongPage({
  prefs,
  setPrefs,
  saved,
  entry,
  number,
  loading,
  error,
  onPickImage,
  onRefresh,
  onDelete,
}: {
  prefs: Prefs;
  setPrefs: SetPrefs;
  saved: CacheEntry[] | null;
  entry: CacheEntry | null;
  number?: number;
  loading: boolean;
  error: string | null;
  onPickImage: (entry: CacheEntry) => void;
  onRefresh: (entry: CacheEntry) => void;
  onDelete: (entry: CacheEntry) => void;
}) {
  if (saved === null) return <p className="tj-note">Loading…</p>;
  if (!entry) {
    return (
      <Module tone="rose" icon="warn" title="Not saved">
        <p className="tj-lead">That tone isn’t saved. <a className="tj-link" href="#/">Back to all tones</a></p>
      </Module>
    );
  }

  return (
    <>
      <div className="tj-crumbs">
        <a className="tj-back" href="#/"><PixelIcon name="back" /> All tones</a>
        {error && <p role="alert" className="tj-error">{error}</p>}
      </div>
      <ToneCard
        tone={entry.result}
        library={entry.library}
        number={number}
        showWhy={prefs.showWhy}
        knobStyle={prefs.knobStyle}
        ampView={prefs.ampView}
        onAmpView={(ampView) => setPrefs({ ampView })}
        tableView={prefs.tableView}
        media={
          <figure className="tj-cover">
            <div className="tj-cover-frame">
              {entry.image ? (
                <img src={entry.image.src} alt="" width={entry.image.width} height={entry.image.height} />
              ) : STATIC ? (
                <div className="tj-cover-empty" />
              ) : (
                <button type="button" className="tj-cover-empty" onClick={() => onPickImage(entry)}>
                  <PixelIcon name="image" size={14} />
                  Choose an image
                </button>
              )}
            </div>
            {entry.image && <figcaption>Image from {entry.image.source}</figcaption>}
          </figure>
        }
        actions={
          STATIC ? undefined : (
            <>
              <Button type="button" onClick={() => onPickImage(entry)}><PixelIcon name="image" /> Image</Button>
              <Button type="button" disabled={loading} onClick={() => onRefresh(entry)}><PixelIcon name="refresh" /> {loading ? "Refreshing…" : "Refresh"}</Button>
              <Button type="button" variant="destructive" onClick={() => onDelete(entry)}><PixelIcon name="trash" /> Delete</Button>
            </>
          )
        }
      />
    </>
  );
}
