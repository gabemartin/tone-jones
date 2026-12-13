# Themes

Every surface is built from the same parts, so a theme only has to paint them once:

| Part | Class | What it is |
| --- | --- | --- |
| Masthead, nav, subbar | `tj-masthead`, `tj-nav-btn`, `tj-subbar` | Page chrome |
| Band | `tj-band` | Column heading ("Find a tone", "Saved tones", the song title) |
| Module | `tj-module` + `tj-module-head` / `tj-module-tabs` / `tj-module-body` / `tj-module-foot` | Every box on the page, with `data-tone="olive|rose"` |
| Strip, blush, cells, tag, meter | `tj-strip`, `tj-blush`, `tj-cells`, `tj-tag`, `tj-meter` | Pieces inside a module body |
| Field, button | `tj-field`, `[data-slot=button]` | Controls |
| Segmented choice | `tj-segmented` (+ `tj-tabs` / `tj-tab` / `tj-tab-count`), `tj-filter` | Part picker and Saved tones filter; painted by the tab rules |
| Gear list and edit dialog | `tj-gear-panel`, `tj-gear-item`, `tj-dialog-form`, `tj-fieldset`, `tj-field-hint` | My gear and its Edit/Add dialog |
| Part tag | `tj-tag tj-part-tag[data-part="bass|rhythm|lead"]` | Which part a saved tone is for |

`contract.css` lays these out and declares every token with a neutral default. Themes override tokens under `[data-theme="…"]` and may add rules. Bass drawings, the control plate and the GarageBand panel are never themed; they are the user's real gear.

## Themes

- **Kaliber 10000** (`kaliber.css`, default). Measured from the June 2003 K10k front page: 3px dot grid, dot-matrix bands, bevelled title strips, angled tabs, blush panels, orange active state. Pixel type is Silkscreen with overridden metrics so 8/16/24px land on whole pixels; body copy is Tahoma 12px. Colors that failed contrast in the original were darkened.
- **Signal Index** (`signal-index.css`). Paper, olive and blush with editorial serif bands.
- **Studio** (`studio.css`). Neutral, rounded, no pixel art.
- **Heavy Metal** (`heavy-metal.css`). 1978 to 1987 sleeves: chrome Metal Mania bands on a black logo plate with a hot-pink hard shadow (Judas Priest, Def Leppard), studded leather belt under the masthead and pyramid studs on strips (Mötley Crüe), brushed-steel title strips, neon pink active states (Hysteria), blood-red rose tone with red-and-gold chrome (Pyromania). Labels are Barlow Condensed; body copy stays Helvetica/Arial 14px.
- **Skeuomorphism** (`skeuomorphism.css`). Soft-lit studio hardware, from four references: white moulded faceplates and pill keys (Retrograde plug-in), a graphite chassis with smoked-glass readouts (BASSMAKER plug-in), amber numerals and a glowing knob arc (smart-home dial panels), matte greys with grain (Kosma identity). One rule: the body is matte and monochrome, and anything that is on is lit behind glass. Olive is the amber channel, rose the violet one; focus rings are violet so focus never reads as "on". Labels are Archivo at 112% width, body copy Archivo 14px, readouts Oxanium.

## Add a theme

1. Copy `studio.css` to `web/src/themes/your-theme.css` and change the selector to `[data-theme="your-theme"]`. Set the base block and the `.dark` block.
2. Import it from `web/src/styles.css` after `contract.css`.
3. Add `{ id: "your-theme", label: "Your theme" }` to `THEMES` in `web/src/prefs.tsx`.
4. Add the id to the theme list in the inline script in `web/index.html` so the first paint matches the saved choice.

Per-tone tokens (`--m-*`, `--cell-*`, `--tag-*`, `--band-ink`, `--dots`) can be set on `[data-tone="rose"]` to give the finder and the song column a second color, as Kaliber does. Hide the pixel icons with `--m-icon-display: none`; hide the logo with `.tj-mark { display: none }`.
