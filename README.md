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

### Option C: any chat assistant

**Ask AI** in the nav bar, on every page of the app and the public site, copies a research brief for Claude, ChatGPT, Gemini or any other assistant. No login or API key. Paste it into a chat with your request: extend a saved tone, add a song, add a guitar or bass, or add a whole other set of gear. The brief says how Tone Jones stores data, lists your gear and every saved tone (the open song in full, with its cached sources), and asks for at least 5 sources and a reply that ends in a JSON change set.

Assistants that can open links can skip the paste: **Copy short prompt** points them at the public copy, https://gabemartin.github.io/tone-jones/agent/brief.md (one per song under `agent/songs/`, all listed in https://gabemartin.github.io/tone-jones/llms.txt).

To save the reply, put it in a file and run:

```bash
npm run apply -- reply.md --dry-run
npm run apply -- reply.md
```

Or paste it into Claude Code or Cursor and ask it to apply the change set. Everything is checked before anything is written. Tones get the same checks and refresh merge as a lookup, so a setting the reply changes without citing a source stays as it was. Gear sets are saved in `.cache/gear-sets/`; `npm run apply -- --gear-sets` lists them and `npm run apply -- --use-gear-set <id>` switches to one, keeping your current gear as a set.

How the data is stored: [docs/data-model.md](docs/data-model.md). The brief is built by `shared/agent-brief.ts` from the same registries the app uses, and `npm run export:agent` writes the public copies (it runs on every Pages build and refuses to write anything that looks like an API key).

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
3. Commit `web/public/catalog/`, `web/public/agent/`, `web/public/llms.txt` and `docs/data-model.md`, and push.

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
| `npm run export:catalog` | Copy saved tones and images into `web/public/catalog/`, then refresh the agent kit |
| `npm run export:agent` | Write the research brief, per-song briefs, schemas, `llms.txt` and `docs/data-model.md` |
| `npm run apply -- <reply>` | Apply a change set from an assistant's reply (`--dry-run` to check only) |
| `npm run build:pages` | Read-only catalog build for GitHub Pages |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:keys` | Fail if any fixture's file name no longer matches its cache key |

## License

MIT. See [LICENSE](LICENSE).
