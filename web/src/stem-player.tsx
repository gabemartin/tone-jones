/**
 * Prototype page for the stem player, at /stem-player.html.
 * Songs come from shared/stems.ts (audio in web/public/stems/); you can also pick your own
 * isolated part and backing track from your computer.
 */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Module } from "./components/Module";
import { SegmentedTabs } from "./components/SegmentedTabs";
import { StemPlayer, type StemTrack } from "./components/StemPlayer";
import { PART_IDS, PARTS, type Part } from "../../shared/parts";
import { STATIC } from "./mode";
import { DEFAULT_PART_LEVEL, stemSongName, stemSongsFor } from "../../shared/stems";
import "./styles.css";

type Song = { id: string; name: string; title: string; part: Part; partLevel: number; isolated: StemTrack; backing: StemTrack };

const songs: Song[] = stemSongsFor(STATIC).map((s) => {
  const dir = `${import.meta.env.BASE_URL}stems/${s.id}`;
  return { id: s.id, name: stemSongName(s), title: s.title, part: s.part, partLevel: s.partLevel, isolated: { src: `${dir}/${s.isolated}` }, backing: { src: `${dir}/${s.backing}` } };
});

/** The song named in the URL hash (#<song id>), so a song can be linked to; otherwise the first. */
const songFromHash = () => songs.find((s) => s.id === location.hash.slice(1)) ?? songs[0] ?? null;

const LEVELS_KEY = "tone-jones:stem-levels";

/** Part levels you've set by ear, by song id. They override the song's `partLevel` on this device. */
function useSavedLevels() {
  const [levels, setLevels] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(LEVELS_KEY) ?? "{}");
    } catch {
      return {};
    }
  });
  const save = (id: string, level: number) => {
    const next = { ...levels, [id]: level };
    localStorage.setItem(LEVELS_KEY, JSON.stringify(next));
    setLevels(next);
  };
  return [levels, save] as const;
}

/** A part choice and two file inputs; builds a Song from local files. */
function StemPicker({ onPick }: { onPick: (song: Song) => void }) {
  const [part, setPart] = useState<Part>("bass");
  const [isolated, setIsolated] = useState<File | null>(null);
  const [backing, setBacking] = useState<File | null>(null);

  useEffect(() => {
    if (!isolated || !backing) return;
    const urls = [URL.createObjectURL(isolated), URL.createObjectURL(backing)];
    onPick({ id: "", name: "", title: isolated.name.replace(/\.[^.]+$/, ""), part, partLevel: DEFAULT_PART_LEVEL, isolated: { src: urls[0] }, backing: { src: urls[1] } });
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
  const [song, setSong] = useState<Song | null>(songFromHash);
  const [savedLevels, saveLevel] = useSavedLevels();
  // Stems picked from your computer have no id, so their level lives only on the song itself.
  const partLevel = song ? (savedLevels[song.id] ?? song.partLevel) : DEFAULT_PART_LEVEL;
  const setPartLevel = (level: number) => song && (song.id ? saveLevel(song.id, level) : setSong({ ...song, partLevel: level }));

  useEffect(() => {
    if (song?.id) history.replaceState(null, "", `#${song.id}`);
  }, [song]);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
      <a className="text-sm text-muted-foreground" href={import.meta.env.BASE_URL}>← Tone Jones</a>
      {songs.length > 1 && (
        <SegmentedTabs
          label="Song"
          value={song?.id ?? ""}
          onChange={(id) => setSong(songs.find((s) => s.id === id) ?? null)}
          options={songs.map((s) => ({ value: s.id, label: s.name }))}
        />
      )}
      {song && (
        <Module title={song.title} icon="note">
          <StemPlayer
            label={PARTS[song.part].label}
            isolated={song.isolated}
            backing={song.backing}
            partLevel={partLevel}
            onPartLevelChange={setPartLevel}
          />
        </Module>
      )}
      <Module title="Your own stems" icon="list">
        <StemPicker onPick={setSong} />
      </Module>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StemPlayerPage />);
