/**
 * Prototype page for the stem player, at /stem-player.html.
 * Song audio never ships with the site: in `npm run dev` it plays the stems in web/public/stems/
 * (which git ignores), and anywhere you can pick your own isolated part and backing track.
 */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Module } from "./components/Module";
import { StemPlayer, type StemTrack } from "./components/StemPlayer";
import { PART_IDS, PARTS, type Part } from "../../shared/parts";
import { STATIC } from "./mode";
import "./styles.css";

type Song = { title: string; part: Part; isolated: StemTrack; backing: StemTrack };

const DEV_DIR = "/stems/david-bowie--suffragette-city";
/** Local stems for development; never deployed. */
const DEV_SONG: Song | null = STATIC
  ? null
  : { title: "David Bowie · Suffragette City", part: "bass", isolated: { src: `${DEV_DIR}/bass.mp3` }, backing: { src: `${DEV_DIR}/backing.mp3` } };

/** A part choice and two file inputs; builds a Song from local files. */
function StemPicker({ onPick }: { onPick: (song: Song) => void }) {
  const [part, setPart] = useState<Part>("bass");
  const [isolated, setIsolated] = useState<File | null>(null);
  const [backing, setBacking] = useState<File | null>(null);

  useEffect(() => {
    if (!isolated || !backing) return;
    const urls = [URL.createObjectURL(isolated), URL.createObjectURL(backing)];
    onPick({ title: isolated.name.replace(/\.[^.]+$/, ""), part, isolated: { src: urls[0] }, backing: { src: urls[1] } });
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [isolated, backing, part, onPick]);

  const file = (label: string, set: (f: File | null) => void) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input type="file" accept="audio/*" onChange={(e) => set(e.target.files?.[0] ?? null)} />
    </label>
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Pick an isolated part and its backing track from your computer. The audio stays on your computer.</p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Part</span>
        <select value={part} onChange={(e) => setPart(e.target.value as Part)}>
          {PART_IDS.map((p) => <option key={p} value={p}>{PARTS[p].label}</option>)}
        </select>
      </label>
      {file(`Isolated ${PARTS[part].label.toLowerCase()}`, setIsolated)}
      {file("Backing track", setBacking)}
    </div>
  );
}

function StemPlayerPage() {
  const [song, setSong] = useState<Song | null>(DEV_SONG);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
      <a className="text-sm text-muted-foreground" href={import.meta.env.BASE_URL}>← Tone Jones</a>
      {song && (
        <Module title={song.title} icon="note">
          <StemPlayer label={PARTS[song.part].label} isolated={song.isolated} backing={song.backing} />
        </Module>
      )}
      <Module title="Your own stems" icon="list">
        <StemPicker onPick={setSong} />
      </Module>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StemPlayerPage />);
