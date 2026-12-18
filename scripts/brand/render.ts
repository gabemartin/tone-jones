/** Renders the link-preview image and home-screen icon from og.html with headless Chrome: npm run brand */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const page = pathToFileURL(path.join(import.meta.dirname, "og.html")).href;
const out = path.resolve(import.meta.dirname, "../../web/public");
const tmp = mkdtempSync(path.join(tmpdir(), "tone-jones-brand-"));

try {
  for (const [file, hash, width, height] of [["og.png", "", 1200, 630], ["apple-touch-icon.png", "#icon", 180, 180]] as const) {
    const shot = path.join(tmp, file);
    // Chrome enforces a minimum window size, so always shoot the full canvas and crop.
    execFileSync(chrome, ["--headless", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=1", "--virtual-time-budget=3000",
      `--user-data-dir=${path.join(tmp, "profile")}`, "--window-size=1200,630", `--screenshot=${shot}`, page + hash], { stdio: "ignore", timeout: 30_000 });
    await sharp(shot).extract({ left: 0, top: 0, width, height }).png({ compressionLevel: 9 }).toFile(path.join(out, file));
  }
  await sharp(path.join(out, "favicon.svg"), { density: 72 * 12 }).resize(32, 32).png().toFile(path.join(out, "favicon-32.png"));
  console.log("Wrote og.png, apple-touch-icon.png and favicon-32.png to web/public/");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
