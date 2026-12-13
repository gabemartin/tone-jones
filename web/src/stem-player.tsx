/**
 * Prototype page for the stem player, at /stem-player.html in `npm run dev`.
 * Stems live in web/public/stems/, which git ignores: they're song audio.
 */
import { createRoot } from "react-dom/client";
import { Module } from "./components/Module";
import { StemPlayer } from "./components/StemPlayer";
import "./styles.css";

const song = { title: "David Bowie · Suffragette City", dir: "/stems/david-bowie--suffragette-city" };

createRoot(document.getElementById("root")!).render(
  <main className="mx-auto max-w-2xl p-6">
    <Module title={song.title} icon="note">
      <StemPlayer label="Bass" isolated={{ src: `${song.dir}/bass.mp3` }} backing={{ src: `${song.dir}/backing.mp3` }} />
    </Module>
  </main>,
);
