/**
 * What a tone request has to do, decided the same way for the browser (POST /api/tone) and the
 * in-editor import skill: return the saved answer, look it up fresh, or build on a previous answer.
 *
 * When the gear for a part changes (a guitar added, a bass edited), the cache key changes too. The
 * newest answer for that song and part under the old gear is then carried over: it is the baseline
 * for the new lookup, its image and source library move to the new key, and the old entry goes.
 */
import type { CacheEntry, ToneRequest } from "../shared/types.js";
import { instrumentsFor, partOf } from "../shared/parts.js";
import { cacheKey, getCached, listCached } from "./cache.js";

/** saved: return `prev` as is. new: no baseline. refresh/context: same gear. gear: carried over from older gear. */
export type LookupKind = "saved" | "new" | "refresh" | "context" | "gear";

export interface LookupPlan {
  kind: LookupKind;
  key: string;
  /** The baseline answer, if any. */
  prev?: CacheEntry;
  /** Instruments for this part that the baseline's gear didn't have (new or edited), for the prompt. */
  added: string[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Newest saved entry for this song and part, under any gear. */
export async function latestForSong(req: Pick<ToneRequest, "song" | "artist" | "part">): Promise<CacheEntry | null> {
  // Match on slugs and the part, not a key prefix: "artist--song--" also starts every guitar key for that song.
  const part = partOf(req);
  const same = (e: CacheEntry) => partOf(e.request) === part && slug(e.request.song) === slug(req.song) && slug(e.request.artist) === slug(req.artist);
  return (await listCached()).find(same) ?? null;
}

export async function planLookup(req: ToneRequest, refresh = false): Promise<LookupPlan> {
  const key = cacheKey(req);
  const hit = await getCached(req);
  const prev = hit ?? (await latestForSong(req)) ?? undefined;
  if (!prev) return { kind: "new", key, added: [] };
  const contextChanged = (prev.request.context ?? "") !== (req.context ?? "");
  const before = new Set(instrumentsFor(prev.request.gear, partOf(req)));
  const added = hit ? [] : instrumentsFor(req.gear, partOf(req)).filter((line) => !before.has(line));
  const kind: LookupKind = contextChanged ? "context" : !hit ? "gear" : refresh ? "refresh" : "saved";
  return { kind, key, prev, added };
}

/** Whether the new answer is merged onto the baseline (only changes with a cited source survive). */
export const isAnchored = (kind: LookupKind) => kind === "refresh" || kind === "gear";

/** The entry a save replaces: the carried-over one when the gear changed, so the song isn't listed twice. */
export const replaces = (plan: LookupPlan) => (plan.prev && plan.prev.key !== plan.key ? plan.prev : undefined);
