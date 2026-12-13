import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CacheEntry, SongImage, Source, ToneRequest, ToneResult } from "../shared/types.js";
import { mergeSources } from "./stabilize.js";
import { imageDimensions } from "./uploads.js";

const CACHE_DIR = path.resolve(".cache/tones");
const FIXTURE_DIR = path.resolve("fixtures");

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** song+artist+gear: changing gear changes the settings, so it changes the key. */
export function cacheKey({ song, artist, gear }: ToneRequest) {
  const h = createHash("sha1").update(JSON.stringify(gear)).digest("hex").slice(0, 8);
  return `${slug(artist)}--${slug(song)}--${h}`;
}

const file = (key: string) => path.join(CACHE_DIR, `${key}.json`);

/** Fill width/height from the stored file and write them back so the next read is free. */
async function withImageSize(entry: CacheEntry): Promise<CacheEntry> {
  const image = entry.image;
  if (!image?.src || (image.width && image.height)) return entry;
  const size = await imageDimensions(image.src);
  if (!size || !/^[a-z0-9-]+$/.test(entry.key)) return entry;
  const next: CacheEntry = { ...entry, image: { ...image, ...size } };
  await writeFile(file(entry.key), JSON.stringify(next, null, 2));
  return next;
}

export async function getCached(req: ToneRequest): Promise<CacheEntry | null> {
  try {
    return withImageSize(JSON.parse(await readFile(file(cacheKey(req)), "utf8")));
  } catch {
    return null;
  }
}

/** `found`: every source the lookup saw (search results included), added to the saved library. */
export async function putCached(request: ToneRequest, result: ToneResult, found: Source[] = []): Promise<CacheEntry> {
  const key = cacheKey(request);
  const prev = await readFile(file(key), "utf8").then((raw) => JSON.parse(raw) as CacheEntry).catch(() => null);
  const entry: CacheEntry = {
    key,
    createdAt: new Date().toISOString(),
    request,
    result,
    ...(prev?.image ? { image: prev.image } : {}),
    library: mergeSources(prev?.library, prev?.result.sources, result.sources, found),
  };
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(file(entry.key), JSON.stringify(entry, null, 2));
  return withImageSize(entry);
}

/** Merge a patch into one cached tone. Pass `image: undefined` to clear a featured image. */
export async function updateCached(key: string, patch: { image?: SongImage }): Promise<CacheEntry | null> {
  if (!/^[a-z0-9-]+$/.test(key)) return null;
  const raw = await readFile(file(key), "utf8").catch(() => null);
  if (!raw) return null;
  const entry = { ...(JSON.parse(raw) as CacheEntry), ...patch };
  await writeFile(file(key), JSON.stringify(entry, null, 2));
  return withImageSize(JSON.parse(await readFile(file(key), "utf8")) as CacheEntry);
}

export async function listCached(): Promise<CacheEntry[]> {
  const names = await readdir(CACHE_DIR).catch(() => []);
  const entries = await Promise.all(
    names.filter((n) => n.endsWith(".json")).map((n) => readFile(path.join(CACHE_DIR, n), "utf8").then(JSON.parse)),
  );
  return Promise.all(entries.map((entry) => withImageSize(entry as CacheEntry))).then((hydrated) =>
    hydrated.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export async function deleteCached(key: string) {
  if (!/^[a-z0-9-]+$/.test(key)) return;
  await rm(file(key), { force: true });
}

/**
 * Copy fixtures/*.json into the cache on start so they work offline. A fixture only replaces a
 * cached entry when the fixture file is newer, so a Refresh isn't wiped by the next server restart.
 */
export async function seedFromFixtures() {
  const names = await readdir(FIXTURE_DIR).catch(() => []);
  for (const n of names.filter((n) => n.endsWith(".json"))) {
    const src = path.join(FIXTURE_DIR, n);
    const { request, result } = JSON.parse(await readFile(src, "utf8"));
    const cached = await stat(file(cacheKey(request))).catch(() => null);
    if (cached && cached.mtimeMs >= (await stat(src)).mtimeMs) continue;
    await putCached(request, result);
  }
}
