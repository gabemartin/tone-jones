/**
 * Songs the stem player can play: an isolated part and its backing track in web/public/stems/<id>/.
 * Add an entry here to add a song. Set `published: false` to keep a song off the live site: it is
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
  /**
   * The isolated part's level (0-1) in "Full song", where the backing plays at 1. Separated stems
   * come out normalized each on its own, so 1 makes the part far too loud. Find the level that
   * matches the record with `npm run stems:balance -- <id> <original mix>`.
   */
  partLevel: number;
  published: boolean;
}

/** Starting level for stems with no measured `partLevel` yet, like ones picked from your computer. */
export const DEFAULT_PART_LEVEL = 0.35;

export const STEM_SONGS: StemSong[] = [
  {
    id: "david-bowie--suffragette-city",
    title: "David Bowie · Suffragette City",
    part: "bass",
    isolated: "bass.mp3",
    backing: "backing.mp3",
    partLevel: DEFAULT_PART_LEVEL,
    published: true,
  },
  {
    id: "aerosmith--sweet-emotion",
    title: "Aerosmith · Sweet Emotion",
    part: "bass",
    isolated: "bass.mp3",
    backing: "backing.mp3",
    partLevel: DEFAULT_PART_LEVEL,
    published: true,
  },
];

/** The song name without the artist, for tight spots like the song switcher. */
export const stemSongName = (s: StemSong) => s.title.split(" · ").pop()!;

/** Songs to show: all of them locally, only published ones on the live site. */
export const stemSongsFor = (live: boolean) => STEM_SONGS.filter((s) => !live || s.published);
