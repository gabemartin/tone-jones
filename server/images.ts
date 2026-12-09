import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ImageCandidate } from "../shared/types.js";

export type { ImageCandidate };

const DIR = path.resolve(".cache/image-search");
const UA = "ToneJones/1.0 (personal local app)";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const quote = (s: string) => s.replace(/"/g, "");

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");

/** True when two names are the same, or one contains the other ("The Kinks" / "Kinks"). */
function near(a: string, b: string) {
  const x = fold(a);
  const y = fold(b);
  return !!x && !!y && (x.includes(y) || y.includes(x));
}

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown | null> {
  let res: Response;
  try {
    res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(5_000),
      headers: { Accept: "application/json", "User-Agent": UA, ...headers },
    });
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : "Image source failed");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Image source failed (${res.status})`);
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function itunes(song: string, artist: string): Promise<ImageCandidate[]> {
  const data = asRecord(await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(`${artist} ${song}`)}&entity=song&limit=20`));
  const rows = Array.isArray(data?.results) ? data.results : [];
  const out: ImageCandidate[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    const art = str(row?.artworkUrl100);
    if (!art) continue;
    const track = str(row?.trackName) || song;
    const who = str(row?.artistName);
    if (!near(who, artist) || !near(track, song)) continue;
    const album = str(row?.collectionName);
    out.push({
      url: art.replace(/\d+x\d+bb/, "1200x1200bb"),
      thumb: art.replace(/\d+x\d+bb/, "300x300bb"),
      source: "iTunes",
      label: album ? `${track} — ${album}` : track,
    });
  }
  return out;
}

function deezerCover(album: Record<string, unknown> | null, song: string, title: string): ImageCandidate | null {
  const cover = str(album?.cover_xl) || str(album?.cover_big);
  if (!cover || cover.includes("/cover//")) return null;
  const albumTitle = str(album?.title);
  return {
    url: cover,
    thumb: str(album?.cover_medium) || cover,
    source: "Deezer",
    label: albumTitle ? `${title || song} — ${albumTitle}` : title || song,
  };
}

async function deezer(song: string, artist: string): Promise<ImageCandidate[]> {
  const q = encodeURIComponent(`artist:"${quote(artist)}" track:"${quote(song)}"`);
  const data = asRecord(await getJson(`https://api.deezer.com/search?q=${q}&limit=6`));
  const rows = Array.isArray(data?.data) ? data.data : [];
  const out: ImageCandidate[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    const cover = deezerCover(asRecord(row?.album), song, str(row?.title));
    if (cover) out.push(cover);
  }
  const artistData = asRecord(await getJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(artist)}&limit=1`));
  const artistRow = asRecord(Array.isArray(artistData?.data) ? artistData.data[0] : null);
  const picture = str(artistRow?.picture_xl);
  const artistName = str(artistRow?.name);
  if (picture && !picture.includes("/artist//") && near(artistName, artist)) {
    out.push({
      url: picture,
      thumb: str(artistRow?.picture_medium) || picture,
      source: "Deezer",
      label: `${artistName || artist} — artist photo`,
    });
  }
  return out;
}

async function covers(song: string, artist: string): Promise<ImageCandidate[]> {
  const q = encodeURIComponent(`recording:"${quote(song)}" AND artist:"${quote(artist)}"`);
  const data = asRecord(
    await getJson(`https://musicbrainz.org/ws/2/recording?query=${q}&fmt=json&limit=3`, { "User-Agent": UA }),
  );
  const recordings = Array.isArray(data?.recordings) ? data.recordings : [];
  const releases: { id: string; title: string }[] = [];
  const seen = new Set<string>();
  for (const raw of recordings) {
    const rels = Array.isArray(asRecord(raw)?.releases) ? (asRecord(raw)?.releases as unknown[]) : [];
    for (const relRaw of rels) {
      const rel = asRecord(relRaw);
      const id = str(rel?.id);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      releases.push({ id, title: str(rel?.title) || song });
      if (releases.length >= 4) break;
    }
    if (releases.length >= 4) break;
  }
  const found = await Promise.all(
    releases.map(async (rel) => {
      const info = asRecord(await getJson(`https://coverartarchive.org/release/${rel.id}`, { "User-Agent": UA }));
      const images = Array.isArray(info?.images) ? info.images : [];
      const front = images.map(asRecord).find((img) => img?.front === true) ?? asRecord(images[0]);
      const thumbs = asRecord(front?.thumbnails);
      const thumb = str(thumbs?.large) || str(thumbs?.small);
      if (!thumb) return null;
      return {
        url: `https://coverartarchive.org/release/${rel.id}/front-1200`,
        thumb,
        source: "Cover Art Archive",
        label: rel.title,
      } satisfies ImageCandidate;
    }),
  );
  return found.filter((item): item is ImageCandidate => !!item);
}

async function wikiOne(title: string, fallback: string): Promise<ImageCandidate | null> {
  const page = asRecord(await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`));
  if (!page || page.type === "disambiguation") return null;
  const original = asRecord(page.originalimage);
  const thumb = asRecord(page.thumbnail);
  const url = str(original?.source) || str(thumb?.source);
  if (!url.startsWith("http")) return null;
  return {
    url,
    thumb: str(thumb?.source) || url,
    source: "Wikipedia",
    label: str(page.title) || fallback,
  };
}

async function wiki(song: string, artist: string): Promise<ImageCandidate[]> {
  const pages = await Promise.all([
    wikiOne(artist, artist),
    wikiOne(`${artist} (band)`, artist),
    wikiOne(`${song} (${artist} song)`, song),
  ]);
  return pages.filter((item): item is ImageCandidate => !!item);
}

async function from(fn: () => Promise<ImageCandidate[]>): Promise<{ ok: boolean; items: ImageCandidate[] }> {
  try {
    return { ok: true, items: await fn() };
  } catch {
    return { ok: false, items: [] };
  }
}

/** Album art and artist photos from free sources. Repeat searches read `.cache/image-search/`. */
export async function searchImages(song: string, artist: string): Promise<ImageCandidate[]> {
  const file = path.join(DIR, `${slug(artist)}--${slug(song)}.json`);
  try {
    const cached = JSON.parse(await readFile(file, "utf8")) as unknown;
    if (Array.isArray(cached) && cached.length) return cached as ImageCandidate[];
  } catch {
    /* miss or unreadable: search again */
  }
  const batches = await Promise.all([
    from(() => itunes(song, artist)),
    from(() => deezer(song, artist)),
    from(() => covers(song, artist)),
    from(() => wiki(song, artist)),
  ]);
  const seen = new Set<string>();
  const results: ImageCandidate[] = [];
  for (const item of batches.flatMap((batch) => batch.items)) {
    if (!item.url.startsWith("http")) continue;
    const key = item.url.split("?")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(item);
  }
  // A source that timed out must not freeze a partial list. The next search tries again.
  if (!results.length || batches.some((batch) => !batch.ok)) return results;
  await mkdir(DIR, { recursive: true });
  await writeFile(file, JSON.stringify(results, null, 2));
  return results;
}
