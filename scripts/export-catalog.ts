import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CacheEntry } from "../shared/types.js";

const root = path.resolve(import.meta.dirname, "..");
const tonesDir = path.join(root, ".cache/tones");
const uploadsDir = path.join(root, ".cache/uploads");
const outDir = path.join(root, "web/public/catalog");
const imagesDir = path.join(outDir, "images");

const names = (await readdir(tonesDir)).filter((name) => name.endsWith(".json"));
const entries = await Promise.all(
  names.map((name) => readFile(path.join(tonesDir, name), "utf8").then((raw) => JSON.parse(raw) as CacheEntry)),
);
entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

await rm(imagesDir, { recursive: true, force: true });
await mkdir(imagesDir, { recursive: true });

const catalog: CacheEntry[] = [];
for (const entry of entries) {
  const { context: _context, ...request } = entry.request;
  let image = entry.image;
  if (image?.src) {
    const file = path.basename(image.src);
    if (!/^[a-f0-9]+\.webp$/.test(file)) throw new Error(`Unexpected image path: ${image.src}`);
    await copyFile(path.join(uploadsDir, file), path.join(imagesDir, file));
    image = { ...image, src: `catalog/images/${file}` };
  }
  catalog.push({ ...entry, request, ...(image ? { image } : {}) });
}

await writeFile(path.join(outDir, "tones.json"), `${JSON.stringify(catalog, null, 2)}\n`);
const withImages = catalog.filter((entry) => entry.image).length;
console.log(`Exported ${catalog.length} tones (${withImages} with images) to web/public/catalog/`);
