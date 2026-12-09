#!/usr/bin/env node
/**
 * Checks a Tone Jones theme for completeness, registration and contrast.
 *
 *   node .cursor/skills/tone-jones-theme/scripts/check-theme.mjs <theme-id> [--file path/to/theme.css]
 *
 * Exit code 1 when there are errors. No dependencies.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../..");
const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith("--"));
const fileArg = args.includes("--file") ? args[args.indexOf("--file") + 1] : null;

if (!id) {
  console.error("Usage: check-theme.mjs <theme-id> [--file web/src/themes/<id>.css]");
  process.exit(2);
}

const themePath = path.resolve(root, fileArg ?? `web/src/themes/${id}.css`);
const contractPath = path.resolve(root, "web/src/themes/contract.css");
const stylesPath = path.resolve(root, "web/src/styles.css");
const prefsPath = path.resolve(root, "web/src/prefs.tsx");
const indexPath = path.resolve(root, "web/index.html");
const readmePath = path.resolve(root, "web/src/themes/README.md");

const errors = [];
const warnings = [];
const info = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null);
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

// ---------- canonical token list ----------

const contract = read(contractPath);
if (!contract) {
  console.error(`Missing ${contractPath}`);
  process.exit(2);
}
const rootBlock = strip(contract).match(/:root\s*\{([\s\S]*?)\n\}/);
const contractTokens = rootBlock ? [...rootBlock[1].matchAll(/--([a-z0-9-]+)\s*:/g)].map((m) => m[1]) : [];

const PALETTE = [
  "background", "foreground", "card", "card-foreground", "popover", "popover-foreground",
  "primary", "primary-foreground", "secondary", "secondary-foreground", "muted", "muted-foreground",
  "accent", "accent-foreground", "destructive", "border", "input", "ring", "radius",
  "tj-sans", "tj-heading", "tj-mono", "mark-on", "mark-off",
];
const SIZE = new Set([
  "shell-w", "aside-w", "col-pad", "col-gap", "band-h", "strip-h", "btn-h", "field-h",
  "m-head-h", "m-foot-h", "m-pad", "m-radius", "m-shadow", "m-icon-display", "thumb", "thumb-mat",
  "label-font", "label-transform", "label-tracking", "body-size", "body-line", "meta-size",
  "value-font", "value-font-lg", "band-font", "band-transform", "tj-sans", "tj-heading", "tj-mono", "radius",
]);
const ALL = [...new Set([...PALETTE, ...contractTokens])];
const COLOR = ALL.filter((t) => !SIZE.has(t));

// ---------- parse the theme file ----------

const themeCss = read(themePath);
if (!themeCss) {
  console.error(`Theme file not found: ${themePath}`);
  process.exit(2);
}
const css = strip(themeCss);

/** Top-level blocks as { selector, body }, descending into @media. */
function blocks(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const selector = text.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < text.length && depth > 0) {
      if (text[j] === "{") depth++;
      else if (text[j] === "}") depth--;
      j++;
    }
    const body = text.slice(open + 1, j - 1);
    if (/^@media|^@supports|^@layer/.test(selector)) out.push(...blocks(body));
    else out.push({ selector, body });
    i = j;
  }
  return out;
}

const scopes = new Map(); // "light:base" | "light:rose" | "dark:base" | "dark:rose" -> Map(token -> value)
const themeSel = `[data-theme="${id}"]`;
let fontFaces = 0;
let characterRules = 0;

for (const { selector, body } of blocks(css)) {
  if (selector.startsWith("@font-face")) {
    fontFaces++;
    for (const m of body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      const p = path.resolve(path.dirname(themePath), m[1]);
      if (!m[1].startsWith("data:") && !fs.existsSync(p)) err(`@font-face src not found: ${m[1]}`);
    }
    continue;
  }
  const parts = selector.split(",").map((s) => s.trim());
  const mine = parts.filter((s) => s.includes(themeSel) || s.includes(`:root:not([data-theme])`));
  if (mine.length === 0) {
    if (/data-theme=/.test(selector)) warn(`Block for another theme in this file: ${selector.slice(0, 60)}`);
    continue;
  }
  const decls = [...body.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)];
  if (decls.length === 0) {
    characterRules++;
    continue;
  }
  const s = mine[0];
  const dark = /\.dark\b/.test(s);
  const tone = s.match(/data-tone="([a-z]+)"/)?.[1] ?? (/\.tj-module\b|dialog-content/.test(s) ? "olive" : null);
  const key = `${dark ? "dark" : "light"}:${tone && tone !== "olive" ? tone : "base"}`;
  if (!scopes.has(key)) scopes.set(key, new Map());
  const map = scopes.get(key);
  for (const [, name, value] of decls) map.set(name, value.trim());
}

const light = scopes.get("light:base") ?? new Map();
const dark = scopes.get("dark:base") ?? new Map();

// ---------- completeness ----------

const missingLight = ALL.filter((t) => !light.has(t));
const missingDark = COLOR.filter((t) => !dark.has(t));
if (!scopes.has("light:base")) err(`No base block found for ${themeSel}`);
if (!scopes.has("dark:base")) err(`No dark block found for ${themeSel}.dark`);
if (missingLight.length) err(`Base block missing ${missingLight.length} token(s): ${missingLight.map((t) => "--" + t).join(", ")}`);
if (missingDark.length) err(`Dark block missing ${missingDark.length} color token(s): ${missingDark.map((t) => "--" + t).join(", ")}`);

for (const toneKey of ["light:rose", "dark:rose"]) {
  if (!scopes.has(toneKey)) warn(`No ${toneKey} block: the finder and song column will match the default tone. Fine if intended.`);
  else info.push(`${toneKey}: ${scopes.get(toneKey).size} token(s) overridden`);
}
info.push(`${fontFaces} @font-face block(s), ${characterRules} character rule block(s)`);

// ---------- sizes ----------

const px = (v) => {
  const m = v?.match(/(\d+(?:\.\d+)?)px/);
  return m ? Number(m[1]) : null;
};
const fontSize = (v) => {
  const m = v?.match(/(\d+(?:\.\d+)?)px\s*\//) ?? v?.match(/(\d+(?:\.\d+)?)px/);
  return m ? Number(m[1]) : null;
};
const checkMin = (token, min, get, label) => {
  const v = light.get(token);
  if (!v) return;
  const n = get(v);
  if (n == null) warn(`--${token}: could not read a px value from "${v}"`);
  else if (n < min) err(`--${token} is ${n}px; ${label} must be at least ${min}px`);
};
checkMin("body-size", 12, px, "body copy");
checkMin("meta-size", 11, px, "captions");
checkMin("label-font", 8, fontSize, "labels");
checkMin("band-font", 18, fontSize, "bands");
checkMin("btn-h", 20, px, "buttons");
checkMin("field-h", 20, px, "fields");
checkMin("m-head-h", 16, px, "module title strips");
if (light.get("tj-sans") && /silkscreen|pixel|press start|vt323|metal mania|blackletter|fraktur/i.test(light.get("tj-sans"))) {
  err(`--tj-sans is a display or pixel face ("${light.get("tj-sans")}"); body copy must use a text face`);
}

// ---------- registration ----------

const styles = read(stylesPath) ?? "";
const prefs = read(prefsPath) ?? "";
const index = read(indexPath) ?? "";
const readme = read(readmePath) ?? "";
const themeFileName = path.basename(themePath);
if (!new RegExp(`@import\\s+["']\\./themes/${themeFileName.replace(".", "\\.")}["']`).test(styles)) err(`styles.css does not import ./themes/${themeFileName}`);
else if (styles.indexOf(`themes/${themeFileName}`) < styles.indexOf("themes/contract.css")) err(`styles.css must import ${themeFileName} after contract.css`);
if (!new RegExp(`id:\\s*["']${id}["']`).test(prefs)) err(`prefs.tsx THEMES has no entry with id "${id}"`);
if (!new RegExp(`["']?${id}["']?\\s*:\\s*1`).test(index)) err(`index.html themes map has no "${id}" entry (first paint will fall back)`);
if (!readme.includes(id) && !readme.toLowerCase().includes(id.replace(/-/g, " "))) warn(`themes/README.md does not mention "${id}"`);
for (const m of styles.matchAll(/@import\s+["']@fontsource(?:-variable)?\/([^/"']+)/g)) {
  const pkg = m[0].includes("-variable") ? `@fontsource-variable/${m[1]}` : `@fontsource/${m[1]}`;
  if (!fs.existsSync(path.resolve(root, "node_modules", pkg))) err(`styles.css imports ${pkg} but it is not installed`);
}

// ---------- contrast ----------

function resolve(token, chain, depth = 0) {
  if (depth > 12) return null;
  for (const map of chain) {
    if (map.has(token)) {
      const v = map.get(token);
      const ref = v.match(/^var\(--([a-z0-9-]+)(?:\s*,\s*(.+))?\)$/);
      if (ref) return resolve(ref[1], chain, depth + 1) ?? (ref[2] ? parseColor(ref[2]) : null);
      return parseColor(v);
    }
  }
  return null;
}

function parseColor(v) {
  if (!v) return null;
  v = v.trim().toLowerCase();
  if (v === "white") return [255, 255, 255];
  if (v === "black") return [0, 0, 0];
  if (v === "transparent") return "transparent";
  let m = v.match(/^#([0-9a-f]{3})$/);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16));
  m = v.match(/^#([0-9a-f]{6})(?:ff)?$/);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = v.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)\s*\)$/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  m = v.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/); // border shorthand like "1px solid #333"
  if (m && /^\d+px\s+\w+\s+#/.test(v)) return parseColor("#" + m[1]);
  return null;
}

const lum = ([r, g, b]) => {
  const f = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const PAIRS = [
  ["foreground", "background", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["foreground", "field-bg", 4.5],
  ["destructive", "card", 4.5],
  ["masthead-fg", "masthead-bg", 4.5],
  ["masthead-dim", "masthead-bg", 4.5],
  ["footer-fg", "footer-bg", 4.5],
  ["btn-fg", "btn-bg", 4.5],
  ["btn-active-fg", "btn-active-bg", 4.5],
  ["btn-on-fg", "btn-on-bg", 4.5],
  ["count-fg", "count-bg", 4.5],
  ["m-head-fg", "m-head-bg", 4.5],
  ["m-head-dim", "m-head-bg", 4.5],
  ["m-num-fg", "m-num-bg", 4.5],
  ["m-body-fg", "m-body-bg", 4.5],
  ["m-link", "m-body-bg", 4.5],
  ["muted-foreground", "m-body-bg", 4.5],
  ["m-foot-fg", "m-foot-bg", 4.5],
  ["m-strip-fg", "m-strip-bg", 4.5],
  ["m-blush-fg", "m-blush-bg", 4.5],
  ["tab-fg", "tab-bg", 4.5],
  ["tab-on-fg", "tab-on-bg", 4.5],
  ["tag-fg", "tag-bg", 4.5],
  ["thumb-fg", "thumb-bg", 4.5],
  ["cell-dim", "cell-bg", 4.5],
  ["cell-fg", "cell-bg", 4.5],
  ["warning-fg", "warning-bg", 4.5],
  ["warning-head-fg", "warning-head-bg", 4.5],
  ["documented-fg", "documented-bg", 4.5],
  ["best-fg", "best-bg", 4.5],
  ["band-ink", "band-bg", 3.0],
  ["band-ink", "m-body-bg", 3.0],
  ["band-ink", "page-bg", 3.0],
];

const scopeChains = {
  "light:base": [light],
  "light:rose": [scopes.get("light:rose"), light],
  "dark:base": [dark, light],
  "dark:rose": [scopes.get("dark:rose"), dark, scopes.get("light:rose"), light],
};

let unchecked = [];
for (const [name, chain] of Object.entries(scopeChains)) {
  const maps = chain.filter(Boolean);
  if (name.endsWith(":rose") && !scopes.has(name)) continue;
  for (const [fgT, bgT, min] of PAIRS) {
    if (name.endsWith(":rose") && !maps[0].has(fgT) && !maps[0].has(bgT)) continue; // nothing tone-specific to re-check
    if (fgT === "band-ink" && bgT !== "band-bg") {
      const plate = resolve("band-bg", maps);
      if (plate && plate !== "transparent") continue; // the band paints its own surface
    }
    const fg = resolve(fgT, maps);
    const bg = resolve(bgT, maps);
    if (bg === "transparent") continue; // checked against the surfaces below
    if (!fg || !bg || fg === "transparent") {
      if (maps.some((m) => m.has(fgT)) && maps.some((m) => m.has(bgT))) unchecked.push(`${name} --${fgT} on --${bgT}`);
      continue;
    }
    const r = ratio(fg, bg);
    if (r < min) err(`${name}: --${fgT} on --${bgT} is ${r.toFixed(2)}:1, needs ${min}:1`);
  }
  const on = resolve("meter-on", maps);
  const off = resolve("meter-off", maps);
  if (on && off && on !== "transparent" && off !== "transparent" && ratio(on, off) < 1.5) {
    err(`${name}: --meter-on and --meter-off are too close (${ratio(on, off).toFixed(2)}:1); filled segments must read`);
  }
}
if (unchecked.length) warn(`Could not resolve to hex (check by eye or use hex): ${[...new Set(unchecked)].join("; ")}`);

// ---------- report ----------

const show = (title, list) => {
  if (!list.length) return;
  console.log(`\n${title}`);
  for (const l of list) console.log(`  - ${l}`);
};
console.log(`Theme "${id}" (${path.relative(root, themePath)}) against ${ALL.length} tokens`);
show("Info", info);
show("Warnings", warnings);
show("Errors", errors);
console.log(`\n${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
