/**
 * Songs the stem player can play: an isolated part and its backing track in web/public/stems/<id>/.
 * Add an entry here to add a song. Set `published: true` to keep a song off the live site: it is
 * hidden on the Pages build and its audio is left out of the build (it still plays in `npm run dev`).
 */
import type { Part } from "./parts.js";

export interface StemSong {
  /** Folder under web/public/stems/. */
  id: string;
  title: string;
  part: Part;
  /** File names inside the folder. */
  isolated: string;
  backing: string;
  published: boolean;
}

export const STEM_SONGS: StemSong[] = [
  {
    id: "david-bowie--suffragette-city",
    title: "David Bowie · Suffragette City",
    part: "bass",
    isolated: "bass.mp3",
    backing: "backing.mp3",
    published: true,
  },
];

/** Songs to show: all of them locally, only published ones on the live site. */
export const stemSongsFor = (live: boolean) => STEM_SONGS.filter((s) => !live || s.published);
