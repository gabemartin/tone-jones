import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "web/src") } },
  server: { port: 5173, proxy: { "/api": "http://localhost:8787" } },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // Every page under web/: the app and the stem player prototype.
    rollupOptions: { input: { main: path.resolve(__dirname, "web/index.html"), stemPlayer: path.resolve(__dirname, "web/stem-player.html") } },
  },
});
