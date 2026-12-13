import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { rm } from "node:fs/promises";
import { STEM_SONGS } from "./shared/stems";

/** Leave unpublished songs' audio out of the build (see shared/stems.ts). */
const dropUnpublishedStems = (): Plugin => ({
  name: "drop-unpublished-stems",
  apply: "build",
  async closeBundle() {
    for (const s of STEM_SONGS.filter((s) => !s.published)) await rm(path.resolve(__dirname, "dist/stems", s.id), { recursive: true, force: true });
  },
});

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss(), dropUnpublishedStems()],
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
