/**
 * Write the public agent kit: llms.txt, the research brief, one brief per saved song, the data model
 * and JSON Schemas, under web/public/ (served by GitHub Pages), plus docs/data-model.md for the repo.
 *
 * Built from the published catalog (web/public/catalog/tones.json) and the default gear, which is what
 * the public site shows, so it runs the same in CI with no .cache/. Refuses to write if any file looks
 * like it holds a secret.
 *
 *   npm run export:agent
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CacheEntry } from "../shared/types.js";
import { DEFAULT_SETUP } from "../shared/default-gear.js";
import { agentKitFiles, dataModelSection, findSecrets } from "../shared/agent-brief.js";

const root = path.resolve(import.meta.dirname, "..");
const publicDir = path.join(root, "web/public");
const entries = JSON.parse(await readFile(path.join(publicDir, "catalog/tones.json"), "utf8")) as CacheEntry[];

const files: Record<string, string> = {
  ...Object.fromEntries(Object.entries(agentKitFiles(entries, DEFAULT_SETUP)).map(([rel, text]) => [path.join(publicDir, rel), text])),
  [path.join(root, "docs/data-model.md")]: `# How Tone Jones stores data\n\n<!-- Generated from shared/agent-brief.ts by npm run export:agent. Edit that file, not this one. -->\n\n${dataModelSection("").trim()}\n`,
};

const leaks = Object.entries(files).flatMap(([file, text]) => findSecrets(text).map((p) => `${path.relative(root, file)}: matches ${p}`));
if (leaks.length) {
  console.error(`Refusing to write the agent kit; it looks like it contains a secret:\n${leaks.join("\n")}`);
  process.exit(1);
}

await rm(path.join(publicDir, "agent"), { recursive: true, force: true });
for (const [file, text] of Object.entries(files)) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
}
const kb = Math.round(Object.values(files).reduce((n, t) => n + t.length, 0) / 1024);
console.log(`Wrote the agent kit: ${Object.keys(files).length} files (${kb} KB) for ${entries.length} tones, in web/public/agent/, web/public/llms.txt and docs/data-model.md`);
