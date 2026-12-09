---
name: tone-jones-theme
description: Create or revise a visual theme for the Tone Jones web app (web/src/themes). Use when the user asks for a new theme, a restyle, a "look" (e.g. "create an 80's heavy metal theme"), or asks why a theme is incomplete. Covers research, token mapping, fonts, dark mode, registration, the completeness checker, and visual verification.
---

# Tone Jones theme

A theme is one CSS file that fills every token in `web/src/themes/contract.css`, plus a few character rules. Components never change for a theme. Instrument drawings (bass illustration, control plate, GarageBand panel) are never themed; they are the user's real gear.

Non-negotiable: the result must stay a clear, usable tool. Period flavor goes into chrome, type for labels, color and ornament. Body copy stays readable, contrast passes, focus is visible, dark mode is a real palette.

## Workflow

Copy this list and work through it in order.

```
- [ ] 1. Brief: 5 concrete traits with sources
- [ ] 2. Map traits to slots (one signature element)
- [ ] 3. Fonts: install, import, metrics
- [ ] 4. Write web/src/themes/<id>.css from reference/template.css (light + dark + rose tone)
- [ ] 5. Register: styles.css, prefs.tsx, index.html, themes/README.md
- [ ] 6. node .cursor/skills/tone-jones-theme/scripts/check-theme.mjs <id>  -> 0 errors
- [ ] 7. npm run typecheck && npm run build
- [ ] 8. Look at it: library, song, canvas, dialog x light/dark x 1280/320, keyboard
- [ ] 9. Report: traits -> where they landed, contrast decisions, what was left out and why
```

### 1. Brief

Research before touching CSS. Produce five traits the user could verify, each tied to a source (period screenshot, record sleeve, poster, UI capture). Sample hex values from the source where you can; say which values are sampled and which are chosen.

For each trait record: **what** (e.g. "chrome bevel type with a hard black drop shadow"), **evidence** (link or file), **where it will go** (slot from step 2). Reject traits that only work as decoration on empty space; this app is dense with text and controls.

### 2. Map traits to slots

The page is built from these parts. Decide what every one looks like; "inherit default" is a decision too, written down.

| Slot | Carries | Tokens |
| --- | --- | --- |
| Masthead | brand bar, dotted logo mark | `--masthead-*`, `--mark-*` |
| Nav | page buttons, pref toggles, theme select | `--nav-*`, `--btn-*`, `--field-*` |
| Band | big column headings | `--band-*` |
| Module | every box: frame, title strip, body, footer | `--m-*` |
| Strip / blush / cells / tag / meter | pieces inside a module | `--m-strip-*`, `--m-blush-*`, `--cell-*`, `--tag-*`, `--meter-*` |
| Tabs | bass switcher, canvas fixtures | `--tabs-bg`, `--tab-*` |
| Status | tuning warning, documented marker, best tag | `--warning-*`, `--documented-*`, `--best-*` |
| Tones | `data-tone="olive"` (library, signal chain) and `"rose"` (finder, song column) | same tokens, scoped |

Pick **one signature element** that carries the identity (Kaliber: the 3px dot grid and dot-matrix bands). Everything else stays quiet so the signature reads. Full token map with "where it appears on screen": [reference/tokens.md](reference/tokens.md). DOM hooks and the extra-rule patterns (angled tabs, bevel buttons, dotted headings, dialog): [reference/anatomy.md](reference/anatomy.md).

### 3. Fonts

- Body: a text face at 12 to 15px (`--body-size`), 1.3 to 1.5 leading. Never a display face.
- Labels (`--label-font`): short uppercase labels can take a display or pixel face. Minimum 8px for a pixel face designed for 8px, otherwise 11px.
- Bands (`--band-font`): display face allowed, 20 to 32px.
- Install from fontsource: `npm install @fontsource/<name>` or `@fontsource-variable/<name>`; add `@import "@fontsource/<name>/400.css";` to `web/src/styles.css` above the theme imports. Check the license in the package before shipping.
- Pixel fonts must land on whole pixels: use sizes that are integer multiples of the design size and wrap the font in an `@font-face` with `ascent-override` / `descent-override` so the baseline is an integer. See the `Silkscreen Grid` block in `web/src/themes/kaliber.css`.

### 4. Write the CSS

Copy [reference/template.css](reference/template.css) to `web/src/themes/<id>.css`, replace `THEME_ID`, and fill every token. Keep the three blocks: base, `.dark`, and the rose tone (light and dark). The template lists every token the checker requires; do not delete lines you have not decided.

Rules while filling:

- Dark mode is a second palette with the same hierarchy, not an inversion. Decide which surfaces stay light (photos, plates) and which go dark.
- Text/background pairs at 4.5:1 or better. Bands may be 3:1 if `--band-font` is 24px or larger. If the period color fails, keep the hue and move lightness; note it in the report.
- Keep the `--ring` focus color visible on both the page and module bodies.
- Button and field heights 20px or more; icon buttons stay 18 to 24px with the whole box clickable.
- Add character rules under `[data-theme="<id>"]` only. Never edit `contract.css` or components for a theme. If a hook is missing, say so and stop; do not fork the components.

### 5. Register

1. `web/src/styles.css`: `@import "./themes/<id>.css";` after `contract.css`.
2. `web/src/prefs.tsx`: add `{ id: "<id>", label: "<Label>" }` to `THEMES`.
3. `web/index.html`: add `"<id>": 1` to the `themes` map in the inline script, so the first paint matches the saved choice.
4. `web/src/themes/README.md`: one line under Themes describing the look and its sources.

### 6. Check

```bash
node .cursor/skills/tone-jones-theme/scripts/check-theme.mjs <id>
```

Execute it; it reports missing tokens per block, registration gaps, and contrast for every text pair it can resolve (hex values, including `var()` chains). Fix until it prints `0 errors`. Pairs it cannot resolve (oklch, color-mix) are listed as unchecked; verify those by eye or convert to hex.

### 7. Build

`npm run typecheck && npm run build`.

### 8. Look at it

Dev server: `npm run dev` (web on the port in `vite.config.ts`). In the browser, select the theme from the Theme menu, then check all of:

- `#/` library, `#/song/<key>` setup sheet, `#/canvas`, and the image dialog (Image button on a card)
- light and dark
- 1280px and 320px wide: no horizontal scroll, long titles wrap, tabs wrap
- keyboard: Tab through nav, cards, bass tabs; focus ring visible everywhere
- if the band uses a mask or pattern: zoom in; letters must sit on the grid
- the GarageBand panel and bass plate look unchanged except for the frame around them

Take screenshots and compare against the brief's sources side by side.

### 9. Report

List the five traits and where each landed, the contrast adjustments made, anything from the brief that was dropped for usability, and the exact commands to see the theme.

## Example brief: "80's heavy metal"

Traits and mapping, to show the expected depth:

1. **Chrome lettering with black drop shadow** (album logos, 1984 to 1988) -> `--band-font` display face (e.g. `@fontsource/metal-mania` for bands only), `.tj-band-text` gets a `text-shadow: 2px 2px 0 #000` rule; body stays Tahoma/Verdana.
2. **Black leather and brushed steel** -> `--m-body-bg` near-black, `--m-head-bg` a steel gradient via an extra rule on `.tj-module-head`, `--m-frame` and `--m-frame-in` as a light and dark steel edge.
3. **Hot pink and electric cyan spot color** (tour posters) -> `--btn-active-bg`, `--meter-on`, `--m-link`, `--best-bg`; verify 4.5:1 against the dark bodies (pink #ff2d95 on #111 passes; on white it does not).
4. **Studded strips** -> `--m-strip-bg` with a repeating radial gradient in a `.tj-strip` rule; keep strip text at 4.5:1.
5. **Rose tone becomes blood red** -> `[data-tone="rose"]` block: `--m-head-bg`, `--m-blush-bg`, `--band-ink`.

Dark is the natural default here; the light palette still has to exist and pass. Leave the bass drawings alone.
