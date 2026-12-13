# Tone Jones

Tone Jones looks up a bass tone for a song and fits it to your basses and amp, including GarageBand settings. Each knob is marked documented or inferred.

**Refresh** keeps the saved answer as the baseline. A setting only changes when the new answer cites a source for it, so refreshing the same song twice gives the same bass and settings. The terminal prints a `[refresh]` line listing what changed and why.

Every lookup also saves the sources it found, cited or not, in the song's source library (`library` in `.cache/tones/<key>.json`). Each refresh keeps that list, adds what it finds, and gets the list up front so it spends its searches on new sources. The detail page lists the uncited ones under **Also found**.

A fresh clone already includes 13 songs. They load on startup, with no API key.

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

`save.ts` refuses to write until the entry matches the schema. A finished example is `fixtures/eagles--witchy-woman--3bf89146.json`.

## Make it yours

Edit `DEFAULT_GEAR` in `web/src/gear.ts` so the answers match your basses and amp. Changing gear changes the cache key, so a song is generated again for the new rig.

Themes live in `web/src/themes/`. Read `web/src/themes/README.md` to add one. In Cursor, the `tone-jones-theme` skill (`.cursor/skills/tone-jones-theme`) walks through that.

## Publish to GitHub Pages

The public site is a read-only catalog: the songs already saved, with no tone finder and no API. It is built from `web/public/catalog/`, not from the live `.cache/` folder.

One time, in the GitHub repo: Settings, then Pages, then set Source to **GitHub Actions**. After that, every push to `main` publishes https://gabemartin.github.io/tone-jones/.

To add a song to the live site:

1. Add the song locally.
2. Run `npm run export:catalog`.
3. Commit `web/public/catalog/` and push.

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

## License

MIT. See [LICENSE](LICENSE).
