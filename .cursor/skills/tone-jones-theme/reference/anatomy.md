# Anatomy and hooks

What the DOM looks like, which class or attribute to target for character rules, and the patterns already proven in `web/src/themes/kaliber.css`. Read `contract.css` for the base rules behind each hook.

## Page

```
.tj-app
  header.tj-masthead > .tj-shell.tj-masthead-inner
    a.tj-wordmark > svg.tj-mark (.tj-mark-on / .tj-mark-off rects) + .tj-wordmark-text (.tj-wordmark-title, .tj-wordmark-sub)
    .tj-masthead-right > .tj-appearance > label.tj-theme > .tj-theme-field > select.tj-select + button.tj-nav-btn[aria-pressed]
  nav.tj-nav
    .tj-shell.tj-nav-inner
      .tj-nav-group > a.tj-nav-btn[aria-current=page]  (icon box .tj-nav-ico + label)
      .tj-nav-sep
      .tj-prefs > button.tj-nav-btn[aria-pressed]
    .tj-shell.tj-subbar > p.tj-subbar-line
  main.tj-shell.tj-main
  footer.tj-footer
```

States: current page = `[aria-current="page"]`, pressed toggle = `[aria-pressed="true"]`.

## Library (`#/`)

```
.tj-cols
  .tj-col.tj-col-aside[data-tone=rose]
    h2.tj-band > span.tj-band-text
    form.tj-finder
      .tj-module (Song and artist) ... footer with [data-slot=button][data-primary]
      details.tj-module.tj-details > summary.tj-module-head (.tj-details-state::after = open/close text)
    .tj-module (How this works) > ol.tj-sources.tj-steps
  .tj-col.tj-col-main[data-tone=olive]
    h2.tj-band > span.tj-band-text + span.tj-band-count
    .tj-index-list > article.tj-module.tj-entry*
```

Entry card body: `a.tj-entry-link > .tj-thumb + .tj-entry-text (h3.tj-entry-title, .tj-entry-artist, .tj-tag) + .tj-entry-go`, then `.tj-blush > .tj-strip + p.tj-excerpt`, then `.tj-setup > .tj-strip + p.tj-setup-bass + ul.tj-cells`. Footer: `.tj-foot-meter (.tj-meter + .tj-foot-text)` and `.tj-foot-actions > button.tj-icon-btn`.

## Module

```
section.tj-module[data-tone]
  header.tj-module-head
    span.tj-module-icon > svg      (hidden when --m-icon-display: none)
    h2.tj-module-title              (may start with span.tj-module-num "01")
    span.tj-module-aside
  [tabs slot: div.tj-tabs > button.tj-tab[data-active] ]
  div.tj-module-body
  footer.tj-module-foot
```

Inside bodies you will meet: `.tj-strip` (+ `.tj-strip-aside`), `.tj-blush`, `.tj-cells li > .tj-cell-name + .tj-cell-value`, `.tj-tag`, `.tj-meter i[data-on]`, `.tj-documented`, `.tj-best`, `.tj-warning > .tj-warning-head + .tj-warning-body`, `dl.tj-facts`, `ul.tj-knobs`, `.tj-value-main`, `ol.tj-sources li > .tj-source-num + a`, `.tj-divider`, `.tj-note`, `.tj-lead`, `.tj-label > span + input.tj-field`.

## Setup sheet (`#/song/<key>` and `#/canvas`)

```
.tj-sheet
  .tj-col.tj-col-aside[data-tone=rose]   band = song title; modules: Tone NNNN (cover .tj-cover, actions in footer), What it sounds like, How sure is this
  .tj-col.tj-col-main[data-tone=olive]   band = Signal chain; modules 01..04, bass tabs live in the first one
  .tj-col.tj-col-aside.tj-sheet-sources  Sources module (grid-area "sources" under the aside on wide screens)
```

Do not style inside `.tj-instrument-figure`, `.tj-instrument-plate`, or the GarageBand panel (`.tj-fit` wraps it and scales it with CSS zoom). Framing around them is fine.

## Dialog

Base UI dialog portaled to `body`: `[data-slot="dialog-content"] > [data-slot="dialog-header"] ([data-slot="dialog-title"], [data-slot="dialog-description"]) ... form.tj-url-row > input.tj-field + [data-slot="button"][data-variant="outline"]`, close button `[data-slot="dialog-close"]`. Tokens set on `[data-theme]` reach it; tokens scoped to `.tj-module` do not unless the selector list includes `[data-slot="dialog-content"]`.

## shadcn Button

`[data-slot="button"]` with `data-variant` (`default`, `outline`, `secondary`, `ghost`, `destructive`, `link`) and, on the finder submit, `data-primary`. Tailwind utilities on it are layered; any unlayered theme rule wins without `!important`.

## Proven patterns (copy from kaliber.css)

- **Pattern background on columns**: two `linear-gradient` layers sized to the period over a solid color on `.tj-col`; set `--col-pad` and `--col-gap` to multiples of the period so children land on the grid.
- **Dot-matrix heading**: `.tj-band-text` with `mask-image` of two gradients, `mask-size` = period, `mask-composite: intersect`, and a font whose pixel grid equals the period at the chosen size. Verify alignment with a zoomed screenshot.
- **Bevelled strip**: `--m-head-top` (dark line above), `--m-head-hi` (light line inside), `--m-head-line` (dark line below); same trio exists for buttons via `--btn-border`, `--btn-hi`, and an inset shadow rule.
- **Angled tabs**: `clip-path: polygon(0 0, calc(100% - 7px) 0, 100% 100%, 0 100%)` on `.tj-tab`, border removed, extra right padding; keep `:focus-visible` with a negative `outline-offset` so the ring stays inside the clip.
- **Pixel font on whole pixels**: `@font-face` with `ascent-override: 100%; descent-override: 25%`, sizes that are integer multiples of the design size, `font-kerning: none`, `letter-spacing: 0`.
- **Pixel icons**: `PixelIcon` renders 7x7 glyphs; size them with `svg { width: 14px; height: 14px }` (2x) or 7px (1x), never fractional.
- **Dialog as a module**: style `[data-slot="dialog-content"]` with the module frame and `[data-slot="dialog-title"]` as a title strip.

## Things that are not theme work

Changing copy, reordering sections, touching `contract.css`, editing components, adding libraries other than fonts. If a look needs a new hook, add a class in the component once and a default in `contract.css`, and say so in the report.
