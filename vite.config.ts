import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { rm } from "node:fs/promises";
import { STEM_SONGS } from "./shared/stems";
import { openDataFiles } from "./shared/open-data";

/** Leave unpublished songs' audio out of the build (see shared/stems.ts). */
const dropUnpublishedStems = (): Plugin => ({
  name: "drop-unpublished-stems",
  apply: "build",
  async closeBundle() {
    for (const s of STEM_SONGS.filter((s) => !s.published)) await rm(path.resolve(__dirname, "dist/stems", s.id), { recursive: true, force: true });
  },
});

const CONTENT_TYPES: Record<string, string> = { ".json": "application/json", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8" };

/**
 * Publish Tone Jones's open data (llms.txt, open/DATA.md, the prompt and JSON Schemas; see
 * shared/open-data.ts). Built from the app's own definitions on every run, so it never goes stale.
 */
const openData = (): Plugin => ({
  name: "open-data",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const file = decodeURIComponent((req.url ?? "").split("?")[0]).replace(/^\/+/, "");
      const body = openDataFiles()[file];
      if (body === undefined) return next();
      res.setHeader("Content-Type", CONTENT_TYPES[path.extname(file)] ?? "text/plain; charset=utf-8");
      res.end(body);
    });
  },
  generateBundle() {
    for (const [fileName, source] of Object.entries(openDataFiles())) this.emitFile({ type: "asset", fileName, source });
  },
});

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss(), dropUnpublishedStems(), openData()],
  resolve: { alias: { "@": path.resolve(__dirname, "web/src") } },
  // host: true also serves on your network (e.g. a phone); the API stays local behind the proxy.
  server: { port: 5173, host: true, proxy: { "/api": "http://localhost:8787" } },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // Every page under web/: the app and the stem player prototype.
    rollupOptions: { input: { main: path.resolve(__dirname, "web/index.html"), stemPlayer: path.resolve(__dirname, "web/stem-player.html") } },
  },
});
