import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const UPLOAD_DIR = path.resolve(".cache/uploads");

const MAX_BYTES = 25 * 1024 * 1024;

function isUrlPayload(body: unknown): body is { url: string } {
  return !!body && typeof body === "object" && !Buffer.isBuffer(body) && typeof (body as { url?: unknown }).url === "string";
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
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "0.0.0.0" || host === "::1") {
    throw new Error("That image URL is not allowed");
  }
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const privateRange = a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
    if (privateRange) throw new Error("That image URL is not allowed");
  }
  return url;
}

export async function fetchImage(raw: string): Promise<Buffer> {
  const url = assertPublicHttp(raw);
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(20_000),
    headers: {
      Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
      "User-Agent": "Mozilla/5.0 (compatible; ToneJones/1.0)",
    },
  });
  if (!res.ok) throw new Error(`Could not fetch image (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error("Image is larger than 25MB");
  return buf;
}

/** Resize to Claude's recommended max edge and store once per pixel contents. */
export async function storeImage(input: Buffer): Promise<string> {
  if (input.length > MAX_BYTES) throw new Error("Image is larger than 25MB");
  const webp = await sharp(input)
    .rotate()
    .resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true })
    .webp()
    .toBuffer();
  const name = `${createHash("sha1").update(webp).digest("hex")}.webp`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), webp);
  return `/api/uploads/${name}`;
}

/** Raw image body, or JSON `{ url }` so the server can fetch hotlink-blocked images. */
export async function saveUpload(body: unknown): Promise<string> {
  if (Buffer.isBuffer(body) && body.length) return storeImage(body);
  if (isUrlPayload(body) && body.url.trim()) return storeImage(await fetchImage(body.url.trim()));
  throw new Error("Send an image or { url }");
}
