import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { CacheEntry, GearProfile } from "../../shared/types";
import { DEFAULT_PART, FAMILIES, PART_IDS, PARTS, partField, partOf, withPart, type Part } from "../../shared/parts";
import { DEFAULT_GEAR } from "./gear";
import { SegmentedTabs } from "@/components/SegmentedTabs";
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
import { usePrefs, type Prefs } from "./prefs";

function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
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
      {canvas ? <Canvas prefs={prefs} /> : <Main prefs={prefs} hash={hash} />}
    </AppChrome>
  );
}

function Main({ prefs, hash }: { prefs: Prefs; hash: string }) {
  const [song, setSong] = useState("");
  const [artist, setArtist] = useState("");
  const [context, setContext] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [contextBusy, setContextBusy] = useState(false);
  const [gear, setGear] = useState<GearProfile>(DEFAULT_GEAR);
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
  }, []);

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

  useEffect(() => {
    if (!entry) return;
    const next = entry.request.context ?? "";
    setSong(entry.request.song);
    setArtist(entry.request.artist);
    // Entries saved before guitars existed have none in their gear: keep the defaults for those.
    setGear({ ...DEFAULT_GEAR, ...entry.request.gear });
    setPart(partOf(entry.request));
    setContext(next);
    setContextOpen(next.trim().length > 0);
  }, [entry]);

  function replace(next: CacheEntry) {
    setSaved((cur) => (cur ?? []).map((item) => (item.key === next.key ? next : item)));
    setPickerFor(null);
  }

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song, artist, ...partField(part), gear, context }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      const list = await loadSaved();
      const gearJson = JSON.stringify(gear);
      const found = list
        .filter((item) => item.request.song === song && item.request.artist === artist && partOf(item.request) === part)
        .sort((a, b) => (JSON.stringify(b.request.gear) === gearJson ? 1 : 0) - (JSON.stringify(a.request.gear) === gearJson ? 1 : 0) || b.createdAt.localeCompare(a.createdAt))[0];
      if (found) location.hash = `#/song/${found.key}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  async function refresh(target: CacheEntry) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...target.request, refresh: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      await loadSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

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
          setGear={setGear}
          part={part}
          setPart={setPart}
          saved={saved}
          numbers={numbers}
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
  setGear,
  part,
  setPart,
  saved,
  numbers,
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
  gear: GearProfile;
  setGear: (g: GearProfile) => void;
  part: Part;
  setPart: (p: Part) => void;
  saved: CacheEntry[] | null;
  numbers: Map<string, number>;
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
              {Object.values(FAMILIES).flatMap(({ gearKey, noun }) => {
                const list = gear[gearKey] ?? [];
                return list.map((name, i) => (
                  <label key={`${gearKey}-${i}`} className="tj-label">
                    <span>{noun.charAt(0).toUpperCase() + noun.slice(1)} {i + 1}</span>
                    <input
                      className="tj-field"
                      value={name}
                      onChange={(e) => setGear({ ...gear, [gearKey]: list.map((item, j) => (j === i ? e.target.value : item)) })}
                    />
                  </label>
                ));
              })}
              <label className="tj-label">
                <span>Rig</span>
                <input className="tj-field" value={gear.rig} onChange={(e) => setGear({ ...gear, rig: e.target.value })} />
              </label>
              <label className="tj-label">
                <span>Alt amp</span>
                <input className="tj-field" value={gear.altAmp ?? ""} onChange={(e) => setGear({ ...gear, altAmp: e.target.value })} />
              </label>
            </div>
          </details>
        </form>
        {error && <p role="alert" className="tj-error">{error}</p>}

        <Module tone="rose" icon="list" title="How this works" bodyClassName="tj-module-body-flush">
          <ol className="tj-sources tj-steps">
            <li><span className="tj-source-num">01</span><span>Pick a part, then type a song and artist. Open <b>My gear</b> once so the answer fits your basses, guitars and amp.</span></li>
            <li><span className="tj-source-num">02</span><span>You get the best bass or guitar for the part, every knob on it, the interface gain and GarageBand settings. Each is marked documented or inferred.</span></li>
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
            <p className="tj-lead">Search for a song on the left. The result is saved here with the bass and the settings to play it.</p>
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
                  <SongTile key={item.key} entry={item} number={numbers.get(item.key) ?? 0} onPickImage={onPickImage} onDelete={onDelete} />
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
        number={number}
        showWhy={prefs.showWhy}
        knobStyle={prefs.knobStyle}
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
