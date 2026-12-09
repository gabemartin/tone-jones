# Token map

Every token, what it paints, and the contrast pair the checker tests. Values are CSS; `font` tokens are full `font` shorthands (`weight size/line family`). Tokens marked **base** are sizes and type; set them once in the base block. Everything else is a color (or a border/shadow carrying a color) and must be set in both the base block and `.dark`.

## Type and sizes (base only)

| Token | Paints | Notes |
| --- | --- | --- |
| `--tj-sans` | body copy everywhere | text face, 12 to 15px |
| `--tj-heading` | entry titles, `font-heading` | can equal `--tj-sans` |
| `--tj-mono` | knob values, `code` | monospace or pixel face |
| `--label-font` | module titles, strips, tags, cells, nav buttons, footers, dt labels | short uppercase labels; 8px pixel or 11px+ |
| `--label-transform` | case of all labels | `uppercase` or `none` |
| `--label-tracking` | letter-spacing of labels | `0` for pixel fonts |
| `--body-size` / `--body-line` | paragraphs, excerpts, facts | integer px |
| `--meta-size` | captions, notes, artist line | 11 to 13px |
| `--value-font` | cell values ("10 / 10") | bold |
| `--value-font-lg` | knob readings on the sheet | 16 to 18px |
| `--band-font` / `--band-transform` | column headings | display allowed |
| `--radius` | shadcn radius; also buttons/fields/tags | `0` for hard-edged themes |
| `--shell-w` / `--aside-w` | page width / left column width | 1180 / 288 to 300 |
| `--col-pad` / `--col-gap` | padding inside a column, gap between modules | multiples of the pattern period if the column has one |
| `--band-h` / `--strip-h` | heights | integer px |
| `--btn-h` / `--field-h` | nav button and input heights | 20px or more |
| `--m-head-h` / `--m-foot-h` / `--m-pad` | module title strip, footer, body padding | |
| `--m-radius` / `--m-shadow` | module corners and shadow | |
| `--m-icon-display` | pixel icon box in module heads | `inline-grid` or `none` |
| `--thumb` / `--thumb-mat` | thumbnail size and white mat | |

## Page

| Token | Paints | Pair |
| --- | --- | --- |
| `--background` / `--foreground` | page text defaults, shadcn | fg on bg 4.5 |
| `--card` / `--card-foreground` | shadcn surfaces, meter track | |
| `--popover` / `--popover-foreground` | dialog default | |
| `--primary` / `--primary-foreground` | shadcn default button in Studio/Signal | |
| `--secondary`, `--accent`, `--muted` (+ `-foreground`) | shadcn tints | muted-fg on bg and on card 4.5 |
| `--destructive` | error text, delete | on card 4.5 |
| `--border` / `--input` / `--ring` | default rules, field borders, focus ring | ring visible on page and module bodies |
| `--page-bg` | outside the content area | |
| `--masthead-bg` / `--masthead-fg` / `--masthead-dim` / `--masthead-rule` | brand bar | fg and dim on bg 4.5 |
| `--mark-on` / `--mark-off` | bright and dim dots of the logo | hide with `.tj-mark { display: none }` |
| `--nav-bg` / `--nav-rule` / `--nav-sep` | button bar | |
| `--footer-bg` / `--footer-fg` | bottom strip | 4.5 |

## Buttons and fields

| Token | Paints | Pair |
| --- | --- | --- |
| `--btn-bg` / `--btn-fg` / `--btn-border` / `--btn-hi` | nav buttons, icon buttons, shadcn buttons in Kaliber | fg on bg 4.5 |
| `--btn-ico-bg` / `--btn-ico-line` | icon box on the left of a nav button | |
| `--btn-active-*` | current page button, `[data-primary]` Find tone | 4.5 |
| `--btn-on-*` | pressed toggles (Show why, Dark) | 4.5 |
| `--field-bg` | inputs, select | foreground on field-bg 4.5 |

## Band

| Token | Paints | Pair |
| --- | --- | --- |
| `--band-font` | heading type | |
| `--band-ink` | heading color | on `--band-bg`, else on module body and page bg, 3.0 at 24px+ |
| `--band-bg` | heading background | `transparent` lets the column show |
| `--count-bg` / `--count-fg` | the count box after "Saved tones" | 4.5 |

## Module (set per tone if the tones differ)

| Token | Paints | Pair |
| --- | --- | --- |
| `--m-border` | outer 1px border | |
| `--m-frame` / `--m-frame-in` | inner frame lines (Kaliber: white + pale sage) | |
| `--m-head-bg` / `--m-head-fg` / `--m-head-dim` | title strip, title, right-side note | fg and dim on bg 4.5 |
| `--m-head-top` / `--m-head-hi` / `--m-head-line` | bevel lines above/below the title strip | |
| `--m-icon-bg` / `--m-icon-line` | icon box at the left of the strip | |
| `--m-num-bg` / `--m-num-fg` | "01" step number | 4.5 |
| `--m-body-bg` / `--m-body-fg` | module body | 4.5 |
| `--m-link` | red titles, links, back link | on body 4.5 |
| `--m-foot-bg` / `--m-foot-fg` / `--m-foot-line` | footer strip (meters, actions) | 4.5 |
| `--m-strip-bg` / `--m-strip-fg` | inner strips (SETUP, PLAYING NOTES) | 4.5 |
| `--m-blush-bg` / `--m-blush-fg` / `--m-blush-line` | "What it sounds like" panel | 4.5 |
| `--m-dots-line` | dotted dividers, source list rules | |
| `--dots` / `--dots-gap` | Kaliber column pattern (theme-specific, optional) | |

## Pieces

| Token | Paints | Pair |
| --- | --- | --- |
| `--tabs-bg` / `--tab-bg` / `--tab-fg` / `--tab-on-bg` / `--tab-on-fg` / `--tab-border` | bass and fixture tabs | fg on bg, on-fg on on-bg 4.5 |
| `--tag-bg` / `--tag-fg` | tuning tag, small tags | 4.5 |
| `--thumb-bg` / `--thumb-fg` / `--thumb-border` | thumbnail frame, initials fallback | 4.5 |
| `--cell-bg` / `--cell-line` / `--cell-dim` / `--cell-fg` | setting cells ("VOLUME 10 / 10"), form labels | dim and fg on cell-bg 4.5 |
| `--meter-on` / `--meter-off` | ten-segment meter | on vs off visibly different |
| `--warning-bg` / `--warning-fg` / `--warning-border` | tuning warning body | 4.5 |
| `--warning-head-bg` / `--warning-head-fg` | tuning warning strip | 4.5 |
| `--documented-bg` / `--documented-fg` | "documented [n]" marker | 4.5 |
| `--best-bg` / `--best-fg` | "Best" tag on the first bass tab | 4.5 |

## Where tokens are read from

Tokens on `[data-theme="id"]` apply everywhere, including the portaled dialog. Tokens set on `[data-tone="rose"]` apply to the finder column and the song column; set them on `[data-theme="id"] [data-tone="rose"], [data-theme="id"] .tj-module[data-tone="rose"]`. If you scope module tokens to `.tj-module` (as Kaliber does for olive), add `[data-slot="dialog-content"]` to that selector list so the dialog gets them too.
