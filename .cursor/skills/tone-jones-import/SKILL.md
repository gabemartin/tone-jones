---
name: tone-jones-import
description: Import a song's bass, rhythm guitar or lead guitar tone into Tone Jones from inside the editor (Cursor or Claude Code) instead of the browser's API call, producing the same saved entry POST /api/tone would. Use when the user asks to add, import, generate, look up or refresh a song or tone ("add Witchy Woman by the Eagles", "do Hotel California without the API", "refresh the Santana entry"), or wants a tone entry without spending API credits. Also use when the user pastes a reply from another chat assistant that contains a `tonejones.changes` change set and asks to apply, save or import it.
---

## Applying a change set from another assistant

The app's **Ask AI** dialog gives the user a research brief (`shared/agent-brief.ts`) to paste into any chat. The reply ends in a fenced JSON block with `"format": "tonejones.changes"`. When the user pastes one and asks to apply it:

1. Write the reply as-is to `.cache/drafts/reply-<date>.md`.
2. `npm run apply -- .cache/drafts/reply-<date>.md --dry-run` (the script is `scripts/apply.ts` in this skill). Fix nothing silently: if it reports errors, show them and ask whether to correct the JSON (and what to), or ask the assistant again.
3. On 0 errors, run it without `--dry-run`. Report what it saved and any warnings (for example, fewer than 5 sources).
4. If it printed a layout proposal or a look for a new instrument, offer to add them to `shared/instruments.ts` and `shared/my-instruments.ts`.

The rest of this skill is the research-it-yourself path.

# Tone Jones import

The browser's Find button sends `POST /api/tone`. The server builds a prompt, gives Claude a web search tool (6 searches max) and the `submit_tone_settings` tool, checks the answer with `complete()`, then saves it with `putCached()` to `.cache/tones/<key>.json`.

This skill runs the same pipeline with you doing the research. The prompt, tool schema and refresh anchor all come from `server/tone-spec.ts`, the module the API route imports. The cache key and storage come from `server/cache.ts`. So the entry an import writes has the same file name, shape and storage as one from the browser, and it opens the same way in the UI.

Never write `.cache/tones/*.json` by hand. Always save through `save.ts`.

## Workflow

Copy this checklist and work through it in order.

```
- [ ] 1. Brief:    npx tsx .cursor/skills/tone-jones-import/scripts/brief.ts "<song>" "<artist>"
- [ ] 2. Research: up to 6 WebSearch calls, all on the tone (none on tuning)
- [ ] 3. Draft:    write the submit_tone_settings object to the path brief printed
- [ ] 4. Save:     npx tsx .cursor/skills/tone-jones-import/scripts/save.ts <key>   (fix until 0 errors)
- [ ] 5. Report:   key, best bass or guitar, what's documented vs inferred, link
```

Run every command from the repo root. No server or API key is needed.

### 1. Brief

```bash
npx tsx .cursor/skills/tone-jones-import/scripts/brief.ts "Witchy Woman" "Eagles"
```

Pass the song and artist as the user typed them. They become part of the cache key, just like the browser's fields. Add `--part rhythm` or `--part lead` for a guitar part; without it the part is bass. The printed prompt and schema change to match the part (guitar uses `guitarSettings`, `ampDesigner` and `pedalboard`).

| Output | Meaning | Do |
| --- | --- | --- |
| `ALREADY SAVED: <key>` (exit 3) | The browser would return the cached entry without calling the API | Stop. Tell the user, and offer `--refresh` |
| `KIND: new` | First time for this song with the default gear | Continue |
| `KIND: refresh` | `--refresh` given: re-sends the saved request, with the previous answer as the baseline | Continue. Follow the anchor rules printed under "A previous answer". `save.ts` then keeps every previous setting your draft doesn't cite a source for, and prints what changed. The anchor also lists the song's saved source library: search for new sources rather than re-finding those, and put every useful page you read in `sources` so the library grows |
| `KIND: gear` | The gear for this part changed since the newest saved entry (e.g. a guitar was added) | Continue, as for refresh. The anchor lists the new or changed instruments: give each a setting for every control and judge the best one again. `save.ts` saves under the new key and replaces the old entry (image and source library carry over) |
| `KIND: context` | `--context file.html` given and it differs from what's saved | Continue. The pasted context is a primary source |

Flags:

- `--part bass|rhythm|lead`: which part to dial in. Default bass.
- `--refresh`: the Refresh button. It reuses the newest saved request for that song and part, including its context, with the gear from My gear. If that gear differs from the saved entry's, the kind is `gear`.
- `--context <file.html>`: the "expanded context" editor. Pass HTML. Images in it with `/api/uploads/...` URLs are written next to the draft as `.context-N.webp`. Read them.

The brief prints the exact user message the API sends, followed by the tool's input schema. That prompt is your instruction set. Follow it the way the API model would. New songs use `DEFAULT_GEAR` from `web/src/gear.ts`, as the home page does.

### 2. Research

Use the `WebSearch` tool (in the `cursor` namespace via `CallDynamicTool`, or your built-in web search in Claude Code).

- Budget: at most 6 searches, the same cap as the API (`MAX_SEARCHES`). `WebFetch` on a page a search returned doesn't count against it. Use it to confirm a quote.
- Don't research tuning. Write `"Standard (E A D G)"` unless the song or artist is well known for another tuning, or a tone source you already found says so. The user checks tuning by ear.
- Cite only pages you actually saw in a search result or a fetch. Never cite a URL from memory.
- Documented means a source states that specific fact for this song, era or player. Everything else is inferred, and inferred is fine.

Search plan, source ranking and field-by-field writing rules: [reference/research.md](reference/research.md).

### 3. Draft

Write one JSON object, exactly the `submit_tone_settings` input, to the `WRITE RESULT TO` path (`.cache/drafts/<key>.json`). Don't wrap it in `key`, `request` or `result`; `save.ts` adds those. A finished example: `fixtures/eagles--witchy-woman--3bf89146.json` (its `result` field).

### 4. Save

```bash
npx tsx .cursor/skills/tone-jones-import/scripts/save.ts <key>
```

It checks three layers, then saves:

1. The tool's JSON schema: types, enums such as GarageBand amp, cabinet and mic names, and required fields.
2. The server's `complete()`, which is the bar the API's retry uses.
3. The prompt's rules: one `bassSettings` (or `guitarSettings`) entry per owned instrument, exact control names for each layout, selector positions, knob ranges (`ten` 0-10, `clock` 1-12), and every source index pointing at a real source.

Errors block the save, so fix the draft and re-run. Warnings are worth fixing but don't block. `--dry-run` validates without writing. On success it prints the saved path and `http://localhost:5173/#/song/<key>`. An existing featured image is kept, the same as the API path.

### 5. Report

State the key, the part, the best bass or guitar, which settings are documented, and the link. If the user wants a cover image, see "Featured image" below.

## Parity: what's identical and what isn't

Identical to the browser path: prompt text, tool schema, refresh anchor, the refresh merge (`server/stabilize.ts`), gear, cache key, the decision between new, refresh, context and already-saved, the on-disk shape, and image preservation. `save.ts --audit` runs the same checks over every saved entry, so you can compare API entries with skill entries.

Unavoidably different:

- **Model and search engine.** The API uses `claude-sonnet-5-5` with Anthropic's web search; here it's your model and your search tool. Same instructions and rules, so the wording differs but the result means the same thing.
- **Stricter output.** The API saves anything that passes `complete()`, including stray `null`s. The skill path also enforces the schema and rules, so its entries are at least as clean.
- **No cost.** No `[usage]` log line and no `X-Cost-USD` header.

If you change the prompt or schema, edit `server/tone-spec.ts` only. Both paths pick it up. Then run `save.ts --audit`.

## Featured image (optional)

The browser doesn't pick an image automatically either; the user picks one in the image dialog. Only add one if asked, and only while `npm run dev` is running:

```bash
curl -s "http://localhost:8787/api/images/search?song=Witchy%20Woman&artist=Eagles"
curl -s -X PUT http://localhost:8787/api/cache/<key>/image -H 'Content-Type: application/json' \
  -d '{"url":"<candidate url>","source":"<candidate source>"}'
```

Prefer the original album's cover (iTunes or Cover Art Archive) over compilations.

## Don't

- Don't change gear in the request. If the user has new gear, add it in My gear (or `.cache/gear.json`) first, then brief.
- Don't re-run a saved song without `--refresh`; the browser wouldn't either.
- Don't mark a setting documented to make it look stronger.
- Don't delete `.cache/drafts/`. It's gitignored scratch space and the record of what was submitted.
