# Tone Jones

Tone Jones looks up a song's bass, rhythm guitar or lead guitar tone and fits it to your instruments and amp, including GarageBand settings (Bass Amp Designer for bass; Amp Designer and Pedalboard for guitar). Each knob is marked documented or inferred.

**Refresh** keeps the saved answer as the baseline. A setting only changes when the new answer cites a source for it, so refreshing the same song twice gives the same bass and settings. The terminal prints a `[refresh]` line listing what changed and why.

Every lookup also saves the sources it found, cited or not, in the song's source library (`library` in `.cache/tones/<key>.json`). Each refresh keeps that list, adds what it finds, and gets the list up front so it spends its searches on new sources. The detail page lists the uncited ones under **Also found**.

A fresh clone already includes 14 tones. They load on startup, with no API key.

## Requirements

- Node.js 22.9 or later (`node -v`)

## Quick start

1. `npm install`
2. `npm run dev`
3. Open http://localhost:5173

The API listens on http://127.0.0.1:8787. The web app proxies `/api` to it. Both stay on your machine.

## Add songs

Use one of these. You do not need both.

### Option A: your own API key

Lookups run in the app. Each one calls Anthropic and costs a few cents. The terminal prints a `[usage]` line with the cost.

1. Create a key at https://console.anthropic.com/settings/keys
2. In the Anthropic console, set a monthly spend limit.
3. `cp .env.example .env`
4. Paste the key as the value of `ANTHROPIC_API_KEY` in `.env`. No quotes.
5. Stop `npm run dev` and start it again.
6. In the app, type a song and artist, then click **Find tone**.

`.env` is gitignored. Do not commit it. If a key is ever pasted into a chat, a commit, or a screenshot, revoke it in the Anthropic console and make a new one.

Without a key, saved songs still open. **Find tone** on a song that is not saved shows: "No ANTHROPIC_API_KEY set…"

### Option B: no API key

Ask Cursor or Claude Code to research the song and save it. This uses that product's own model, not a key in this repo.

1. Open this repo in Cursor or Claude Code.
2. Ask in plain language, for example:
   - `add Witchy Woman by the Eagles`
   - `refresh the Santana entry`
3. The agent follows `.cursor/skills/tone-jones-import`. It researches the tone, checks the result, and writes `.cache/tones/<key>.json`.
4. Reload http://localhost:5173. The song is in the list.

Claude Code reads the same skill through `.claude/skills/tone-jones-import`, a symlink. On Windows, enable symlinks before cloning (`git config --global core.symlinks true`), or copy `.cursor/skills/tone-jones-import` to `.claude/skills/tone-jones-import`.

To run the steps yourself from the repo root:

```bash
npx tsx .cursor/skills/tone-jones-import/scripts/brief.ts "Witchy Woman" "Eagles"
# research, then write the JSON to the path brief.ts prints
npx tsx .cursor/skills/tone-jones-import/scripts/save.ts <key>
```

Add `--part rhythm` or `--part lead` to `brief.ts` for a guitar part. `save.ts` refuses to write until the entry matches the schema. Finished examples: `fixtures/eagles--witchy-woman--3bf89146.json` (bass) and `fixtures/mountain--mississippi-queen--lead--62b932ad.json` (lead).

## Make it yours

Open **My gear** in the app to edit, add or remove basses and guitars and to set your rig. Each instrument has required fields (make, model, pickups, controls; new ones also need strings and scale) and optional context (electronics, setup, notes, finish, year). Your gear is saved in `.cache/gear.json`, which the import scripts read too; `shared/default-gear.ts` is the starting list.

Only sound fields are sent with a lookup. Changing them changes that part's cache key, so a song is generated again for the new rig; finish and year never do. Bass keys hash only the bass gear, so editing guitars never touches saved bass tones.

Parts and instruments are data, not code paths:

- `shared/parts.ts`: every part (bass, rhythm, lead), its instrument family, and the GarageBand plug-ins it uses. Add a part here.
- `shared/instruments.ts`: control layouts (Precision, P/J, Jazz, StingRay, Telecaster, Les Paul). Add one here to get a drawn control plate; otherwise pick Other in My gear and describe the controls.
- `shared/my-instruments.ts`: how each of your instruments looks (body, finish, pickguard, neck, headstock, pickups, bridge, knobs), built from the catalogs in `shared/instrument-spec.ts`. One entry draws a bass or guitar on the tone sheet as a diagram: the body's finish, the pickups in fixed neck/middle/bridge slots on the guard's color, and the knobs and selector in layout order. Body, neck and headstock shapes are recorded but not drawn.
- `shared/gear.ts`: the instrument fields. The edit dialog, validation and the lookup text all come from `INSTRUMENT_FIELDS`, so a new field is one entry.
- `shared/garageband-guitar.ts`: Amp Designer and Pedalboard names, copied from GarageBand's own files.
- `web/src/components/RigModules.tsx`: one tone-sheet module per plug-in. Swap one for a richer view without touching data code.

Themes live in `web/src/themes/`. Read `web/src/themes/README.md` to add one. In Cursor, the `tone-jones-theme` skill (`.cursor/skills/tone-jones-theme`) walks through that.

## Publish to GitHub Pages

The public site is a read-only catalog: the songs already saved, with no tone finder and no API. It is built from `web/public/catalog/`, not from the live `.cache/` folder.

One time, in the GitHub repo: Settings, then Pages, then set Source to **GitHub Actions**. After that, every push to `main` publishes https://gabemartin.github.io/tone-jones/.

To add a song to the live site:

1. Add the song locally.
2. Run `npm run export:catalog`.
3. Commit `web/public/catalog/` and push.

## Open data and the AI prompt

Tone Jones's data model is public and needs no login, so any chat agent can read it and extend the catalog.

- **AI prompt**, in the nav on every page (the live site too): copies a prompt for adding a song tone, an instrument or a gear set. Paste it into any chat with your request. It carries the research rules (at least 5 cited sources; cached or archived articles count), how Tone Jones stores data, your gear, and the exact JSON shape to answer in. Locally it uses My gear; on the live site, the default gear.
- **Public files**, on the live site and in `npm run dev`:
  - `llms.txt`: the index an agent reads first
  - `open/DATA.md`: every file and field, in plain words
  - `open/prompt.txt`: the prompt with every request kind
  - `open/schema/`: JSON Schemas for a saved tone, each part's result and a gear set
  - `open/gear.json`: the default gear set
  - `open/index.json`: every public file

All of it is built from the app's own definitions in `shared/open-data.ts`, so it changes when the schema, gear fields or layouts change. `npm run check:open` checks that every published tone matches the schemas.

To use what a chat returns, see "Extending Tone Jones from any chat" in https://gabemartin.github.io/tone-jones/open/DATA.md. For a song, run `brief.ts`, save the JSON at the path it prints, then run `save.ts`, as in Option B above.

## Security

This server is for you, on this computer.

- It binds to `127.0.0.1` only. It is not for a public host.
- There is no login. Anyone who can reach the port can call it.
- Do not put your API key in the repo, in fixtures, or in a screenshot of `.env`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API and web app together |
| `npm run build` | Static build in `dist/` |
| `npm run export:catalog` | Copy saved tones and images into `web/public/catalog/` |
| `npm run build:pages` | Read-only catalog build for GitHub Pages |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:keys` | Fail if any fixture's file name no longer matches its cache key |
| `npm run check:open` | Check the public schemas and that every published tone matches them |

## License

MIT. See [LICENSE](LICENSE).
