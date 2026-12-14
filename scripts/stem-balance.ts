/**
 * Finds the isolated part's level in "Full song" that best matches the original record, for
 * `partLevel` in shared/stems.ts. Stems usually come out of a separator normalized each on its own,
 * so playing both at 100% makes the part far too loud.
 *
 *   npm run stems:balance -- <song id> <original mix file>
 *
 * It solves for the two stem gains that best rebuild the original mix (least squares), which is
 * exact when the stems were split from that mix, and prints their ratio. Needs ffmpeg on the PATH.
 */
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { STEM_SONGS } from "../shared/stems.js";

/** Plenty for a level fit, and keeps a whole song small in memory. */
const RATE = 22050;

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "..");

/** Decodes any audio file to mono float samples at RATE. */
async function decode(file: string): Promise<Float32Array> {
  const { stdout } = await run("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], {
    encoding: "buffer",
    maxBuffer: 1 << 30,
  });
  return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.byteLength / 4);
}

const dot = (a: Float32Array, b: Float32Array) => {
  let sum = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) sum += a[i] * b[i];
  return sum;
};

/** Gains (backing, part) whose sum best rebuilds the original; the part level is their ratio. */
function matchOriginal(original: Float32Array, backing: Float32Array, part: Float32Array) {
  const [kk, pp, kp, ok, op] = [dot(backing, backing), dot(part, part), dot(backing, part), dot(original, backing), dot(original, part)];
  const det = kk * pp - kp * kp;
  const a = (ok * pp - op * kp) / det;
  const b = (op * kk - ok * kp) / det;
  return b / a;
}

const [id, originalFile] = process.argv.slice(2);
const song = STEM_SONGS.find((s) => s.id === id);
if (!song || !originalFile) {
  console.error(`Usage: npm run stems:balance -- <song id> <original mix file>\nSongs: ${STEM_SONGS.map((s) => s.id).join(", ")}`);
  process.exit(1);
}
const dir = path.join(root, "web/public/stems", song.id);
const [part, backing] = await Promise.all([decode(path.join(dir, song.isolated)), decode(path.join(dir, song.backing))]);
const level = Math.min(1, Math.max(0.01, matchOriginal(await decode(originalFile), backing, part)));
console.log(`${song.title}: set partLevel: ${level.toFixed(2)} in shared/stems.ts (${(20 * Math.log10(level)).toFixed(1)} dB)`);
