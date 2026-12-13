import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { mkdir, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import sharp from "sharp";

export const UPLOAD_DIR = path.resolve(".cache/uploads");

const MAX_BYTES = 25 * 1024 * 1024;

function isUrlPayload(body: unknown): body is { url: string } {
  return !!body && typeof body === "object" && !Buffer.isBuffer(body) && typeof (body as { url?: unknown }).url === "string";
}

const BLOCKED_URL = "That image URL is not allowed";
const MAX_REDIRECTS = 5;

function ipv4Private(ip: string): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  if (!m) return true;
  const a = Number(m[1]);
  const b = Number(m[2]);
  const c = Number(m[3]);
  const d = Number(m[4]);
  if ([a, b, c, d].some((n) => n > 255)) return true;
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/** Eight hextets, or null. Accepts `::` compression and a dotted IPv4 tail. */
function ipv6Hextets(ip: string): number[] | null {
  const bare = ip.split("%")[0].toLowerCase();
  if (bare.includes(".")) {
    const lastColon = bare.lastIndexOf(":");
    const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(bare.slice(lastColon + 1));
    if (!v4) return null;
    const parts = v4.slice(1).map(Number);
    if (parts.some((n) => n > 255)) return null;
    const hi = ((parts[0] << 8) | parts[1]).toString(16);
    const lo = ((parts[2] << 8) | parts[3]).toString(16);
    return ipv6Hextets(`${bare.slice(0, lastColon)}:${hi}:${lo}`);
  }
  const halves = bare.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return null;
  const full = [...head, ...Array(missing).fill("0"), ...tail];
  const nums = full.map((h) => (/^[0-9a-f]{1,4}$/.test(h) ? parseInt(h, 16) : NaN));
  return nums.length === 8 && nums.every((n) => n >= 0 && n <= 0xffff) ? nums : null;
}

function ipv6Private(ip: string): boolean {
  const h = ipv6Hextets(ip);
  if (!h) return true;
  const v4 = (hi: number, lo: number) => ipv4Private(`${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`);
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0xffff) return v4(h[6], h[7]);
  if (h.slice(0, 6).every((n) => n === 0)) return v4(h[6], h[7]);
  if ((h[0] & 0xfe00) === 0xfc00) return true;
  if ((h[0] & 0xffc0) === 0xfe80) return true;
  return false;
}

function isBlockedAddress(ip: string): boolean {
  const bare = ip.split("%")[0];
  if (isIP(bare) === 4) return ipv4Private(bare);
  if (isIP(bare) === 6) return ipv6Private(bare);
  return true;
}

/** Block pasted HTML from making the server fetch loopback or LAN addresses. */
function assertPublicHttp(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid image URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only http(s) image URLs");
  if (url.username || url.password) throw new Error(BLOCKED_URL);
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "0.0.0.0" || host === "::" || host === "::1") {
    throw new Error(BLOCKED_URL);
  }
  if (isIP(host) && isBlockedAddress(host)) throw new Error(BLOCKED_URL);
  return url;
}

/** Reject names that resolve to a private, loopback, or link-local address. */
async function assertPublicResolution(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  let records: { address: string }[];
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("Could not resolve image host");
  }
  if (records.length === 0 || records.some((r) => isBlockedAddress(r.address))) throw new Error(BLOCKED_URL);
}

export async function fetchImage(raw: string): Promise<Buffer> {
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = assertPublicHttp(current);
    await assertPublicResolution(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
      headers: {
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        "User-Agent": "Mozilla/5.0 (compatible; ToneJones/1.0)",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc || hop === MAX_REDIRECTS) throw new Error("Too many image redirects");
      current = new URL(loc, url).href;
      continue;
    }
    if (!res.ok) throw new Error(`Could not fetch image (${res.status})`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error("Image is larger than 25MB");
    return buf;
  }
  throw new Error("Too many image redirects");
}

export type StoredImage = { src: string; width: number; height: number };

const UPLOAD_NAME = /^\/api\/uploads\/([a-f0-9]{40}\.webp)$/;

/** Pixel size of a file this server stored. Null when the path is not one of ours. */
export async function imageDimensions(src: string): Promise<{ width: number; height: number } | null> {
  const name = UPLOAD_NAME.exec(src)?.[1];
  if (!name) return null;
  try {
    const meta = await sharp(path.join(UPLOAD_DIR, name)).metadata();
    if (!meta.width || !meta.height) return null;
    return { width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

/** Resize to Claude's recommended max edge and store once per pixel contents. */
export async function storeImage(input: Buffer): Promise<StoredImage> {
  if (input.length > MAX_BYTES) throw new Error("Image is larger than 25MB");
  const { data: webp, info } = await sharp(input)
    .rotate()
    .resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true })
    .webp()
    .toBuffer({ resolveWithObject: true });
  const name = `${createHash("sha1").update(webp).digest("hex")}.webp`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), webp);
  return { src: `/api/uploads/${name}`, width: info.width, height: info.height };
}

/** Raw image body, or JSON `{ url }` so the server can fetch hotlink-blocked images. */
export async function saveUpload(body: unknown): Promise<StoredImage> {
  if (Buffer.isBuffer(body) && body.length) return storeImage(body);
  if (isUrlPayload(body) && body.url.trim()) return storeImage(await fetchImage(body.url.trim()));
  throw new Error("Send an image or { url }");
}
