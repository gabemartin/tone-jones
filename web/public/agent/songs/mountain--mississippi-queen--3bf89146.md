# Tone Jones research brief: Mississippi Queen

<!-- tonejones-brief v1 · data as of 2026-12-18 · https://gabemartin.github.io/tone-jones/agent/songs/mountain--mississippi-queen--3bf89146.md · source https://github.com/gabemartin/tone-jones -->

You're helping the owner of **Tone Jones**, a personal app that works out how a recorded bass or guitar part was played and translates it into settings for the owner's own instruments, audio interface, GarageBand and practice amp. Every setting is marked documented (a source states it) or inferred (a starting point to adjust by ear).

This brief has everything you need: how to research, the exact answer format, how Tone Jones stores data, the owner's gear, the saved tone for "Mississippi Queen" and every saved tone. **The owner's request is at the end.** Follow it within the rules below.

## 1. How to research

- **Use at least 5 distinct sources.** A source counts if you opened it or saw it in a search result in this conversation, or if it's listed in this brief as a cached source. Cached sources count toward the 5; reopen them if you can. Several pages on one site count once.
- **If you can't browse the web, say so in your first line.** Then use only the cached sources, mark everything else inferred, and say how many sources you actually have. Don't pad the list.
- **Rank sources.** (1) The player, producer or engineer in an interview, liner notes or a gear rundown about this song or session. (2) Album credits (AllMusic, Discogs, Wikipedia) for who played, where and with whom. (3) Dated photos and fan archives for era gear. (4) Gear aggregators (Equipboard) and AI tone sites are leads only, never the only support for a documented setting.
- **Confirm who played the part on the recording first.** Session players are common, and the touring player is often wrong for the record.
- **Documented vs inferred.** Mark a setting documented (give it the source's number) only when a source states that specific fact for this song, session or era. Everything else is inferred, and inferred is fine. Never upgrade a guess.
- **Keep saved answers stable.** When you extend a saved tone, keep the best instrument and every setting unless a source you cite contradicts it. "Different but equally plausible" is not a reason to change. Tone Jones enforces this: on import, an uncited change is reverted.
- **Tuning.** Don't spend research on it. Keep the saved tuning, or standard for a new song, unless a tone source states otherwise.
- **Recommend only the owner's gear.** If the record used something they don't own, pick the closest instrument they have and say what it stands in for.
- Never invent or reconstruct a URL. Quote briefly; don't reproduce articles.

## 2. What to send back

1. **Answer.** A few plain sentences: what you found, and what changes.
2. **Sources.** A numbered list: title, URL and the fact each one supports. Mark cached ones "(cached)". At least 5.
3. **Change set.** Exactly one fenced `json` block in the format below, unless the request is only a question. The owner pastes your whole reply into Claude Code or Cursor in the Tone Jones repo, which validates it before anything is saved, so stick to the schemas.

### Change set (`tonejones.changes` v1)

| Request | op | What to send |
| --- | --- | --- |
| Extend, correct or re-source a saved tone | `upsertTone` | Same song, artist and part as the saved entry. Send the full result (start from the saved one in this brief), not a diff. Keep uncited settings as they are. |
| Add a new song or part | `upsertTone` | A full result matching the tone schema for that part. Settings for every one of the owner's instruments of that family. |
| Add an instrument (guitar, bass) | `addInstrument` | An instrument record. Use a listed control layout when one fits; otherwise `layout: "custom"` with `controls` described, plus a `layoutProposal`. Optional `look` for the diagram. |
| Edit or remove an instrument | `updateInstrument` / `removeInstrument` | The instrument's `id` from the gear list, and only the fields to change. |
| Change the rig or the alternate amp | `setRig` | `rig` and/or `altAmp`. |
| A different set of gear (another rig, a live setup, a friend's gear) | `addGearSet` | A complete gear object with its own `id` and `label`. It's saved alongside the current gear and doesn't replace it until the owner switches. |
| A question only | none | Answer and sources; no change set. |

Rules:
- Gear operations run before tones. A tone must give settings for every instrument of its family the owner has after the change set's gear operations, best match first.
- In a tone result, `sources` lists what you cite; every `source`/`documented` index is 1-based into it. Put other useful pages you read in the change's `library`, so the song's source library grows.
- Control names, GarageBand menu names and pedal names must match the lists in this brief exactly.
- Knobs are `{ "unit": "ten" | "clock", "from": n, "to": n }`: `ten` is a printed 0–10 scale, `clock` is hours 1–12 (7 = minimum, 12 = center, 5 = maximum). GarageBand knobs use `ten`.

Schemas: change set https://gabemartin.github.io/tone-jones/agent/schema/changes.json · tone results bass https://gabemartin.github.io/tone-jones/agent/schema/tone-bass.json · rhythm https://gabemartin.github.io/tone-jones/agent/schema/tone-rhythm.json · lead https://gabemartin.github.io/tone-jones/agent/schema/tone-lead.json · gear https://gabemartin.github.io/tone-jones/agent/schema/gear.json

Example (shape only):

```json
{
  "format": "tonejones.changes",
  "version": 1,
  "summary": "Add a Fender Jazzmaster and set the alternate amp.",
  "changes": [
    {
      "op": "addInstrument",
      "instrument": {
        "family": "guitar",
        "make": "Fender",
        "model": "Jazzmaster",
        "pickups": "two wide single-coils",
        "layout": "custom",
        "controls": "volume, tone, 3-way toggle, rhythm circuit switch with its own volume and tone rollers",
        "strings": "nickel 10–46",
        "scale": "25.5\" scale, rosewood board"
      }
    },
    {
      "op": "setRig",
      "altAmp": "Roland DB-500"
    }
  ]
}
```

## 3. How Tone Jones stores data

Tone Jones has no database. Everything is a JSON file, and the public site is a read-only copy. The app runs on the owner's computer; nothing is stored online except the published catalog.

| Where | What | Shape |
| --- | --- | --- |
| `.cache/gear.json` | The owner's instruments and rig, edited in **My gear**. Falls back to `shared/default-gear.ts`. | `Gear` |
| `.cache/gear-sets/<id>.json` | Other gear sets saved from change sets. Switch with `npm run apply -- --use-gear-set <id>`. | `Gear` + `label` |
| `.cache/tones/<key>.json` | One saved tone per song, part and gear. | `CacheEntry` |
| `.cache/uploads/<sha1>.webp` | Cover art and images pasted into a song's context. | image |
| `.cache/drafts/` | Scratch space for in-editor imports and applied change sets. | JSON |
| `fixtures/*.json` | Seed tones, copied into `.cache/tones` when the server starts. | `CacheEntry` |
| `web/public/catalog/tones.json` | The published catalog: every tone, pasted context removed. Made by `npm run export:catalog`. | `CacheEntry[]` |
| `web/public/agent/`, `llms.txt` | The research brief, per-song briefs, the data model and JSON Schemas. Made by `npm run export:agent`. | Markdown, JSON |
| `shared/*.ts` | Registries the app reads: parts, control layouts, instrument fields, GarageBand menus, instrument looks. | code |

How a tone is keyed:

```text
Gear (.cache/gear.json)              { instruments: Instrument[], rig, altAmp? }
  │ toGearProfile(): one line per instrument, sound fields only
  ▼                                  "Fender Jazz Bass: two single-coil pickups, roundwound 45–105"
GearProfile                          { basses: string[], guitars: string[], rig, altAmp? }
  │
ToneRequest                          { song, artist, part?, gear: GearProfile, context? }
  │ cacheKey() = artist -- song [-- part] -- sha1(that family's gear + rig)[0:8]
  ▼                                  eagles--witchy-woman--3bf89146 · mountain--mississippi-queen--lead--62b932ad
CacheEntry (.cache/tones/<key>.json) { key, createdAt, request, result: ToneResult, image?, library? }
```

- **Parts and families.** A part (bass, rhythm, lead) belongs to a family (bass, guitar). The family decides which gear list it uses, which field names its result has and which GarageBand plug-ins it's dialed in on. Bass entries have no `part` field.
- **Keys follow the gear.** Bass keys hash the basses, rig and alternate amp; guitar keys hash the guitars and rig. Editing an instrument's sound fields gives new keys. The next lookup carries the old answer over as its baseline, then replaces it, keeping its image and source library. Finish and year never change a key.
- **Sources.** `result.sources` is what the answer cites; every `source` and `documented` index points into it, 1-based. `library` is every source any lookup of that song has found, cited or not (the cached articles). Refresh hands the library to the next lookup so it searches for new sources.
- **Stability.** A refresh keeps the previous answer and only takes changes that cite a source (`server/stabilize.ts`).

Types (authoritative versions: `shared/types.ts`, `shared/gear.ts`, `shared/knob.ts`):

```ts
interface Gear { instruments: Instrument[]; rig: string; altAmp?: string }
interface Instrument {
  id: string; family: "bass" | "guitar";
  make: string; model: string; pickups: string; layout: string; controls?: string; strings?: string; scale?: string; electronics?: string; setup?: string; notes?: string; finish?: string; year?: string;
}
interface CacheEntry { key: string; createdAt: string; request: ToneRequest; result: ToneResult; image?: SongImage; library?: Source[] }
interface ToneRequest { song: string; artist: string; part?: "rhythm" | "lead"; gear: GearProfile; context?: string }
interface ToneResult {
  song: string; artist: string; summary: string; caveat?: string; tuning: string; tuningSource?: number;
  setup: { pickupsAndTone: string; bestBass | bestGuitar: string; dampingAndTechnique | pickingAndTechnique: string; bestBassSource | bestGuitarSource?: number };
  bassSettings | guitarSettings: { bass | guitar: string; fit: string; controls: ControlSetting[] }[];  // every owned instrument, best first
  garageband?: BassAmpDesigner;                      // bass
  ampDesigner?: AmpDesigner; pedalboard?: Pedal[];   // guitar
  quickDial: SettingRow[];   // interface gain, panning: only what isn't on a plug-in
  altAmp?: { name: string; caveat?: string; rows: { parameter: string; value: string; knob?: Knob; source?: number }[] };
  realRig?: { gear: string; why?: string; source?: number }[];  // the recording rig, signal order; feeds the NAM view
  sources: Source[];
}
interface ControlSetting { control: string; knob?: Knob; position?: number; value?: string; why?: string; source?: number }
interface SettingRow { section: string; parameter: string; value?: string; detail?: string; why: string; knob?: Knob; source?: number }
interface Knob { unit: "ten" | "clock"; from: number; to: number }
interface Source { title: string; url: string }
```

## 4. Reference

### Parts

| Part | Family | Result fields | GarageBand | Focus |
| --- | --- | --- | --- | --- |
| `bass` | bass | `bassSettings`, `setup.bestBass`, `setup.dampingAndTechnique` | bassAmpDesigner | the bass part |
| `rhythm` | guitar | `guitarSettings`, `setup.bestGuitar`, `setup.pickingAndTechnique` | ampDesigner + pedalboard | Dial in the rhythm guitar part: the main riff or chord part that carries the song. If several guitars play rhythm, pick the most prominent one. |
| `lead` | guitar | `guitarSettings`, `setup.bestGuitar`, `setup.pickingAndTechnique` | ampDesigner + pedalboard | Dial in the lead guitar part: the solo, fills and melodic lines. If there is no separate lead, use the most prominent lead line. |

### Control layouts

Each instrument record names one of these in `layout`, or `custom` with its controls described.

| Layout | Family | Controls (exact names) | Note |
| --- | --- | --- | --- |
| `StingRay HH` | bass | Volume (0–10); Treble (active boost/cut: 5 = flat (center detent), above 5 boosts, below cuts); Bass (active boost/cut: 5 = flat (center detent), above 5 boosts, below cuts); Pickup selector (1 = Bridge, 2 = Both, 3 = Neck) | No mid knob. 3-way selector: 1 = bridge humbucker, 2 = both humbuckers, 3 = neck humbucker. |
| `P/J` | bass | P volume (neck (split-coil) pickup level, 0–10); J volume (bridge (single-coil) pickup level, 0–10); Tone (passive: 10 = full treble, lower rolls off highs) | Assumes the common two-volume, one-tone P/J layout. |
| `Jazz` | bass | Neck volume (0–10); Bridge volume (0–10); Tone (passive: 10 = full treble, lower rolls off highs) |  |
| `Precision` | bass | Volume (0–10); Tone (passive: 10 = full treble, lower rolls off highs) |  |
| `Telecaster` | guitar | Volume (0–10); Tone (passive: 10 = full treble, lower rolls off highs); Pickup selector (1 = Bridge, 2 = Both, 3 = Neck) | Two single-coils. 3-way blade: 1 = bridge pickup, 2 = both, 3 = neck pickup. |
| `Cutlass HSS` | guitar | Volume (0–10); Tone (passive: 10 = full treble, lower rolls off highs); Pickup selector (1 = Bridge, 2 = Bridge + mid, 3 = Mid, 4 = Mid + neck, 5 = Neck) | Bridge humbucker, middle and neck single-coils. 5-way blade: 1 = bridge humbucker, 2 = humbucker + middle, 3 = middle, 4 = middle + neck, 5 = neck. |
| `Les Paul` | guitar | Neck volume (0–10); Bridge volume (0–10); Neck tone (passive: 10 = full treble, lower rolls off highs); Bridge tone (passive: 10 = full treble, lower rolls off highs); Pickup selector (1 = Rhythm, 2 = Both, 3 = Treble) | Two humbuckers. 3-way toggle: 1 = Rhythm (neck), 2 = both, 3 = Treble (bridge). With both on, the two volumes blend them. |

### Instrument fields

| Field | Label | Required | Sent to lookups |
| --- | --- | --- | --- |
| `make` | Make | yes | as the name |
| `model` | Model | yes | as the name |
| `pickups` | Pickups | yes | yes |
| `layout` | Controls | yes | no |
| `controls` | Describe the controls | when layout = custom | no |
| `strings` | Strings | for new instruments | yes |
| `scale` | Scale and neck | for new instruments | yes |
| `electronics` | Electronics and mods | no | yes |
| `setup` | Setup and playing | no | yes |
| `notes` | Notes for the lookup | no | yes |
| `finish` | Finish and look | no | no |
| `year` | Year or origin | no | no |

### GarageBand menus (use these names exactly)

- **Bass Amp Designer** amps: Classic Amp, Modern Amp, Flip Top Amp. Cabinets: Classic 8x10", Flip Top 1x15", Modern 1x15", Modern 1x10", Modern 1x6", Modern 3 Way, Direct (PowerAmp Out), Direct (PreAmp Out). Mics: Condenser 87, Dynamic 20, Dynamic 421.
- **Amp Designer** (guitar) amps: Small Tweed Combo, Large Tweed Combo, Mini Tweed Combo, Large Black Panel Combo, Silver Panel Combo, Mini Black Panel Combo, Small Brown Panel Combo, Blues Blaster Combo, Vintage British Stack, Modern British Stack, Brown Stack, British Blues Combo, Modern American Stack, Studio Combo, British Combo, Small British Combo, Boutique British Combo, Sunshine Stack, Small Sunshine Combo, Stadium Stack, Stadium Combo, Boutique Retro Combo, High Octane Stack, Turbo Stack, Pawnshop Combo, Clean Preamp. Cabinets: Tweed 1x12, Tweed 4x10, Tweed 1x10, Black Panel 4x10, Silver Panel 2x12, Black Panel 1x10, Brown Panel 1x12, Brown Panel 1x15, Vintage British 4x12, Modern British 4x12, Brown 4x12, British Blues 2x12, Modern American 4x12, Studio 1x12, British 2x12, British 1x12, Boutique British 2x12, Sunshine 4x12, Sunshine 1x12, Stadium 4x12, Stadium 2x12, Boutique Retro 2x12, High Octane 4x12, Turbo 4x12, Pawnshop 1x8. EQ types: British Bright, US Classic, Boutique. Mics: Condenser 414, Dynamic 57, Dynamic 609, Ribbon 121. Reverbs: Vintage Spring, Simple Spring, Mellow Spring, Bright Spring, Dark Spring, Resonant Spring, Boutique Spring, Sweet Reverb, Rich Reverb, Warm Reverb.
- **Pedalboard** (guitar): Distortion: Vintage Drive, Hi-Drive, Double Dragon, Tube Burner, Grit, Grinder, Rawk! Distortion, Fuzz Machine, Happy Face Fuzz, Monster Fuzz, Candy Fuzz, Octafuzz; Modulation: Heavenly Chorus, Retro Chorus, Robo Flanger, Flange Factory, Phase Tripper, Phaze 2, Roto Phase, Spin Box, The Vibe, Trem-o-tone, Roswell Ringer; Delay: Blue Echo, Tru-Tape Delay, Tie Dye Delay, Spring Box; Filter: Classic Wah, Modern Wah, Auto Funk, Graphic EQ; Pitch: Dr. Octave, Wham; Dynamics: Squash Compressor.

### Recording rig (optional `realRig` on a tone)

The original gear in signal order, which the app matches to curated Neural Amp Modeler captures. Use one of these ids where it fits, otherwise plain text: `fuzz-face-silicon` (Dallas Arbiter Fuzz Face (silicon)), `hiwatt-dr103` (Hiwatt DR103 Custom 100), `hiwatt-fane-4x12` (4x12 cab with Fane speakers).

### Instrument look catalogs (optional `look` on `addInstrument`)

The app draws each instrument as a diagram, not a realistic body. A look picks from: body `tele`, `strat`, `les-paul`, `cutlass`, `sg`, `precision`, `jazz`, `stingray`; pickguard `tele`, `strat`, `les-paul`, `cutlass`, `sg-batwing`, `precision`, `jazz`, `stingray` in `black`, `white`, `cream`, `tortoise`, `mint`; finish `candy-apple-red`, `black`, `olympic-white`, `white`, `natural`, `3-tone-sunburst`, `vintage-sunburst`, `heritage-cherry-sunburst` or `{ "label", "kind": "solid", "color": "#hex" }`; headstock `fender-small`, `fender-large`, `gibson-open-book`, `epiphone-clipped-ear`, `musicman-4-2`, `fender-bass`, `musicman-3-1`; pickup types `single`, `humbucker`, `p90`, `split-coil`, `jazz-single`, `bass-humbucker` at neck, middle or bridge; bridge `tele-ashtray`, `strat-trem`, `tune-o-matic`, `fender-bass`, `musicman-bass`; knobs `dome`, `top-hat`, `skirted`. Shape: `shared/instrument-spec.ts` (`InstrumentSpec`).

## 5. The owner's gear

Rig: Focusrite Scarlett Solo into an amp sim (GarageBand). Alternate amp (bass tones also get settings for it): Roland DB-500.

| id | Family | Instrument | Layout | Sound |
| --- | --- | --- | --- | --- |
| `p-bass-flats` | bass | Fender Precision Bass | Precision | split-coil P pickup only; flatwound strings |
| `p-bass-pj` | bass | Fender Precision Bass | P/J | split-coil P pickup plus single-coil near the bridge (P/J) |
| `jazz-bass` | bass | Fender Jazz Bass | Jazz | two single-coil pickups |
| `stingray` | bass | Sterling by Music Man StingRay | StingRay HH | two humbuckers (HH) |
| `telecaster` | guitar | Squier Telecaster | Telecaster | two single-coil pickups (standard) |
| `les-paul` | guitar | Epiphone Les Paul | Les Paul | two humbuckers (standard) |
| `cutlass` | guitar | Sterling by Music Man Cutlass HSS | Cutlass HSS | humbucker at the bridge, single-coils in the middle and neck (HSS); nickel 9–42; 25.5" scale, maple board, vintage tremolo |

As stored in `.cache/gear.json`:

```json
{
  "instruments": [
    {
      "id": "p-bass-flats",
      "family": "bass",
      "make": "Fender",
      "model": "Precision Bass",
      "pickups": "split-coil P pickup only",
      "strings": "flatwound strings",
      "layout": "Precision",
      "finish": "Black, black pickguard"
    },
    {
      "id": "p-bass-pj",
      "family": "bass",
      "make": "Fender",
      "model": "Precision Bass",
      "pickups": "split-coil P pickup plus single-coil near the bridge (P/J)",
      "layout": "P/J",
      "finish": "3-tone sunburst, white pickguard; roundwound strings"
    },
    {
      "id": "jazz-bass",
      "family": "bass",
      "make": "Fender",
      "model": "Jazz Bass",
      "pickups": "two single-coil pickups",
      "layout": "Jazz",
      "finish": "Olympic white, red tortoise pickguard; roundwound strings"
    },
    {
      "id": "stingray",
      "family": "bass",
      "make": "Sterling by Music Man",
      "model": "StingRay",
      "pickups": "two humbuckers (HH)",
      "layout": "StingRay HH",
      "finish": "Candy apple red, white pickguard; roundwound strings"
    },
    {
      "id": "telecaster",
      "family": "guitar",
      "make": "Squier",
      "model": "Telecaster",
      "pickups": "two single-coil pickups (standard)",
      "layout": "Telecaster",
      "finish": "Candy apple red, black pickguard"
    },
    {
      "id": "les-paul",
      "family": "guitar",
      "make": "Epiphone",
      "model": "Les Paul",
      "pickups": "two humbuckers (standard)",
      "layout": "Les Paul",
      "finish": "Sunburst, white pickguard"
    },
    {
      "id": "cutlass",
      "family": "guitar",
      "make": "Sterling by Music Man",
      "model": "Cutlass HSS",
      "pickups": "humbucker at the bridge, single-coils in the middle and neck (HSS)",
      "strings": "nickel 9–42",
      "scale": "25.5\" scale, maple board, vintage tremolo",
      "layout": "Cutlass HSS",
      "finish": "White, white pickguard, maple neck",
      "year": "Intro Series"
    }
  ],
  "rig": "Focusrite Scarlett Solo into an amp sim (GarageBand)",
  "altAmp": "Roland DB-500"
}
```

## 6. Saved tones (18)

Sources column: cited + other cached. Full entries: https://gabemartin.github.io/tone-jones/catalog/tones.json. One song's brief: https://gabemartin.github.io/tone-jones/agent/songs/<key>.md. A song in the app: https://gabemartin.github.io/tone-jones/#/song/<key>.

| # | Song | Artist | Part | Best instrument | Tuning | Sources | Key |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0001 | Cool Cat | Queen | bass | Fender Precision Bass | Standard (E A D G) | 9 + 0 | `queen--cool-cat--3bf89146` |
| 0002 | Suffragette City | David Bowie | bass | Fender Precision Bass | Standard (E A D G) | 7 + 0 | `david-bowie--suffragette-city--3bf89146` |
| 0003 | Funk #49 | James Gang | bass | Fender Precision Bass | Standard (E A D G) | 6 + 0 | `james-gang--funk-49--3bf89146` |
| 0004 | Father Christmas | The Kinks | bass | Fender Precision Bass | Standard (E A D G) | 4 + 0 | `the-kinks--father-christmas--3bf89146` |
| 0005 | Christmas Is the Time to Say I Love You | Billy Squire | bass | Fender Precision Bass | Standard (E A D G) | 4 + 0 | `billy-squire--christmas-is-the-time-to-say-i-love-you--3bf89146` |
| 0006 | Black Magic Woman | Santana | bass | Fender Precision Bass | Standard (E A D G) | 5 + 0 | `santana--black-magic-woman--3bf89146` |
| 0007 | Ex's & Oh's | Elle King | bass | Fender Precision Bass | Standard (E A D G) | 5 + 0 | `elle-king--ex-s-oh-s--3bf89146` |
| 0008 | Desire | U2 | bass | Fender Precision Bass | Half-step down (Eb Ab Db Gb) | 6 + 0 | `u2--desire--3bf89146` |
| 0009 | Witchy Woman | Eagles | bass | Fender Precision Bass | Standard (E A D G) | 5 + 0 | `eagles--witchy-woman--3bf89146` |
| 0010 | Magic Man | Heart | bass | Fender Precision Bass | Unverified: Standard (E A D G) | 7 + 0 | `heart--magic-man--3bf89146` |
| 0011 | Psycho Killer | Talking Heads | bass | Fender Precision Bass | Standard (E A D G) | 5 + 0 | `talking-heads--psycho-killer--3bf89146` |
| 0012 | Close To The Edge | Yes | bass | Fender Jazz Bass | Standard (E A D G) | 6 + 0 | `yes--close-to-the-edge--3bf89146` |
| 0013 | Mississippi Queen **(focus)** | Mountain | bass | Sterling by Music Man StingRay | Standard (E A D G) | 6 + 0 | `mountain--mississippi-queen--3bf89146` |
| 0014 | Sweet Emotion | Aerosmith | bass | Fender Jazz Bass | Standard (E A D G) | 5 + 0 | `aerosmith--sweet-emotion--3bf89146` |
| 0015 | Time | Pink Floyd | lead | Squier Telecaster | Standard (E A D G B E) | 6 + 14 | `pink-floyd--time--lead--62b932ad` |
| 0016 | Mississippi Queen | Mountain | lead | Epiphone Les Paul | Standard (E A D G B E) | 3 + 0 | `mountain--mississippi-queen--lead--62b932ad` |
| 0017 | Say It Ain't So | Weezer | bass | Fender Jazz Bass | Half-step down (Eb Ab Db Gb) | 5 + 0 | `weezer--say-it-ain-t-so--3bf89146` |
| 0018 | 16 Days | Whiskeytown | rhythm | Sterling by Music Man Cutlass HSS | Standard (E A D G B E) | 6 + 0 | `whiskeytown--16-days--rhythm--62b932ad` |

## 7. Focus: "Mississippi Queen" by Mountain (bass)

Saved 2026-12-09 as `mountain--mississippi-queen--3bf89146`. App page: https://gabemartin.github.io/tone-jones/#/song/mountain--mississippi-queen--3bf89146

### Cached sources (count toward the 5)

Cited by the saved answer (the numbers its `source` indexes use):
1. Mix: Classic Tracks – Mountain's "Mississippi Queen" (Record Plant NYC, Bob d'Orleans, live basic tracks): https://www.mixonline.com/recording/classic-tracks/classic-tracks-mountains-mississippi-queen-372638
2. Sounds (Nov 20, 1971): Felix Pappalardi interview ("amp's always on 10, bass is completely off and treble is always full, conture's completely full"): https://geirmykl.wordpress.com/2018/02/11/article-about-felix-pappalardi-mountain-from-sounds-november-20-1971/
3. Guitar World: Mountain's Felix Pappalardi and Leslie West on "Mississippi Queen" (Gibson EB-1 & EB-0, modified Sunn amps): https://www.guitarworld.com/features/mountain-mississippi-queen-on-TV-1970
4. MusicRadar: Leslie West on recording "Mississippi Queen" for Climbing! (1970): https://www.musicradar.com/news/mountain-mississippi-queen-leslie-west-interview
5. Equipboard: Felix Pappalardi (Gibson EB-1, Gibson EB-0, picks): https://equipboard.com/pros/felix-pappalardi
6. Roland DB-500 Owner's Manual (Tube Drive mode, 15" Shape switch, 3-band EQ): https://www.cosmosmusic.com/upload/board/board_pds_manual/DB-500_e1.pdf

### Saved entry

To extend it, send an `upsertTone` with this `request` (song, artist, part) and a full `result` built from this one: keep its settings and sources, change only what a cited source supports, and append new sources after the existing ones so the old indexes stay valid.

```json
{
  "key": "mountain--mississippi-queen--3bf89146",
  "createdAt": "2026-12-09T12:03:06.931Z",
  "request": {
    "song": "Mississippi Queen",
    "artist": "Mountain",
    "gear": {
      "basses": [
        "Fender Precision Bass: split-coil P pickup only, flatwound strings",
        "Fender Precision Bass: split-coil P pickup plus single-coil near the bridge (P/J)",
        "Fender Jazz Bass: two single-coil pickups",
        "Sterling by Music Man StingRay: two humbuckers (HH)"
      ],
      "rig": "Focusrite Scarlett Solo into an amp sim (GarageBand)",
      "altAmp": "Roland DB-500"
    }
  },
  "result": {
    "song": "Mississippi Queen",
    "artist": "Mountain",
    "tuning": "Standard (E A D G)",
    "summary": "A thick, snarling, full-time tube-overdriven tone with heavy neck-humbucker wool and biting upper-mid bark. Felix Pappalardi locks into Corky Laing's cowbell-counted stomp, leaving crisp holes under Leslie West's Les Paul Junior riff before answering with gritty, singing blues fills.",
    "caveat": "Pappalardi's exact Record Plant studio chain for this track isn't logged separately from his 1970–71 Mountain rig (a modified Gibson EB-1/EB-0 straight into cranked Sunn tube stacks), so the GarageBand settings translate his 1971 Sounds interview settings onto Bass Amp Designer.",
    "setup": {
      "bestBass": "4 Sterling by Music Man StingRay (two humbuckers, HH): Pappalardi played a short-scale Gibson EB-1 or EB-0 with a hot neck humbucker, which you don't own; soloing the StingRay's neck humbucker (position 3) with Bass slightly boosted and Treble near flat is the closest match to that thick, high-output neck-humbucker drive.",
      "pickupsAndTone": "Select position 3 (neck humbucker only), set Volume to 8–10 so you can clean up slightly from the bass as Pappalardi did, nudge Bass to 6 for Gibson-style low-mid weight, and keep Treble around 5–6 so the overdrive barks without harsh active clank.",
      "dampingAndTechnique": "Play with a medium-heavy pick between the pickups for the barking attack that cuts through the fuzz, and mute hard with both your fretting fingers and picking palm during the riff's stops so the cranked amp stays dead quiet in the vocal gaps. Dig in with wide blues bends and finger vibrato on the upper-register fills."
    },
    "bassSettings": [
      {
        "bass": "Sterling by Music Man StingRay: two humbuckers (HH)",
        "fit": "Closest match: soloing the neck humbucker puts a hot, thick bucker near the neck like Pappalardi's Gibson EB-1/EB-0.",
        "controls": [
          {
            "control": "Volume",
            "knob": {
              "unit": "ten",
              "from": 8,
              "to": 10
            },
            "why": "Full output drives the amp hard, with room to roll back slightly for dynamics as Pappalardi described."
          },
          {
            "control": "Treble",
            "knob": {
              "unit": "ten",
              "from": 5,
              "to": 6
            },
            "why": "Flat to a hair boosted keeps upper-harmonic bite for the fuzz without glassy active zing."
          },
          {
            "control": "Bass",
            "knob": {
              "unit": "ten",
              "from": 6,
              "to": 6
            },
            "why": "A small boost thickens the neck humbucker toward a mahogany Gibson's heavy fundamental."
          },
          {
            "control": "Pickup selector",
            "position": 3,
            "why": "The neck humbucker alone mimics the single neck mudbucker on an EB-1 or EB-0."
          }
        ]
      },
      {
        "bass": "Fender Precision Bass: split-coil P pickup plus single-coil near the bridge (P/J)",
        "fit": "Strong runner-up: the split-coil with roundwounds snarls nicely under heavy tube drive, though leaner than a neck humbucker.",
        "controls": [
          {
            "control": "P volume",
            "knob": {
              "unit": "ten",
              "from": 10,
              "to": 10
            },
            "why": "The split-coil carries the thick, punchy core that takes overdrive best."
          },
          {
            "control": "J volume",
            "knob": {
              "unit": "ten",
              "from": 0,
              "to": 2
            },
            "why": "Off or barely cracked open so the bridge pickup doesn't thin out the wooly neck growl."
          },
          {
            "control": "Tone",
            "knob": {
              "unit": "ten",
              "from": 7,
              "to": 9
            },
            "why": "Mostly open so the roundwounds feed enough harmonic grit into the cranked amp."
          }
        ]
      },
      {
        "bass": "Fender Precision Bass: split-coil P pickup only, flatwound strings",
        "fit": "Gets the heavy, short-decay vintage weight, though flatwounds have less chainsaw sizzle on top than the record.",
        "controls": [
          {
            "control": "Volume",
            "knob": {
              "unit": "ten",
              "from": 10,
              "to": 10
            },
            "why": "Wide open to push the tube preamp as hard as a passive pickup can."
          },
          {
            "control": "Tone",
            "knob": {
              "unit": "ten",
              "from": 10,
              "to": 10
            },
            "why": "Full treble preserves every bit of upper-mid bark that flatwounds have."
          }
        ]
      },
      {
        "bass": "Fender Jazz Bass: two single-coil pickups",
        "fit": "Furthest match: single-coils are cleaner and scoopier than a Gibson humbucker, so solo the neck pickup to thicken it up.",
        "controls": [
          {
            "control": "Neck volume",
            "knob": {
              "unit": "ten",
              "from": 10,
              "to": 10
            },
            "why": "The neck pickup gives the fattest, roundest drive voice on a Jazz Bass."
          },
          {
            "control": "Bridge volume",
            "knob": {
              "unit": "ten",
              "from": 0,
              "to": 2
            },
            "why": "Kept off or nearly off to avoid phasey mid scoop when both pickups are full."
          },
          {
            "control": "Tone",
            "knob": {
              "unit": "ten",
              "from": 7,
              "to": 8
            },
            "why": "Leaves plenty of bite for the overdrive while trimming single-coil glassiness."
          }
        ]
      }
    ],
    "garageband": {
      "amp": "Classic Amp",
      "cabinet": "Flip Top 1x15\"",
      "mic": "Dynamic 421",
      "channel": "I",
      "bright": true,
      "gain": {
        "unit": "ten",
        "from": 8,
        "to": 9
      },
      "eq": {
        "on": true,
        "bass": {
          "unit": "ten",
          "from": 2,
          "to": 3
        },
        "mid": {
          "unit": "ten",
          "from": 7,
          "to": 8
        },
        "midFreq": 2,
        "treble": {
          "unit": "ten",
          "from": 8,
          "to": 9
        }
      },
      "graphicEq": {
        "on": true,
        "position": "pre",
        "bands": [
          -4,
          -1,
          2,
          3,
          3,
          2,
          -2
        ]
      },
      "compressor": {
        "on": true,
        "mode": "soft",
        "comp": {
          "unit": "ten",
          "from": 3,
          "to": 4
        },
        "gain": {
          "unit": "ten",
          "from": 5,
          "to": 5
        }
      },
      "master": {
        "unit": "ten",
        "from": 5,
        "to": 6
      },
      "directBox": 0,
      "documented": {
        "gain": 2,
        "bass": 2,
        "mid": 2,
        "treble": 2
      },
      "why": {
        "amp": "The 1969 all-tube Classic head is the closest match in GarageBand to Pappalardi's cranked late-60s Sunn tube heads.",
        "cabinet": "A vintage 15\" cabinet approximates the looser cone breakup of his Sunn 2x15 enclosures.",
        "mic": "The 421 captures wide-range punch with an upper-mid lift akin to JBL D140 15s.",
        "channel": "Channel I (0 dB) matches the active StingRay and lets passive basses hit the preamp harder for grit.",
        "bright": "Bright on echoes the top-end amp mod Pappalardi said Mountain's tech added for bark and attack.",
        "gain": "Pappalardi ran his amp wide open on 10 for full-time tube distortion.",
        "eq": "Bass cut with mids and treble pushed translates his 'bass off, treble and contour full' Sunn setup.",
        "bass": "Pappalardi kept amp bass completely off so the heavy neck pickup wouldn't fart out under distortion.",
        "mid": "Pappalardi ran his contour full up, keeping the distortion vocal and thick.",
        "midFreq": "The middle band focuses the push in the meaty growl register.",
        "treble": "Pappalardi kept amp treble full up to pull bite and snarl out of a dark neck humbucker.",
        "graphicEq": "Pre-EQ trims 40 Hz mud before distortion, thickens 250–1560 Hz like a Gibson mudbucker, and shaves 6.6 kHz fizz.",
        "compressor": "Tube saturation already compresses heavily, so only light leveling is needed.",
        "comp": "Low compression adds a touch of sustain without flattening bass-volume dynamics.",
        "compGain": "Unity makeup gain keeps output balanced.",
        "compMode": "Soft mode preserves pick attack and tube-like sag.",
        "master": "Moderate output level keeps the channel fader out of digital clipping.",
        "blend": "Set to 0 (all amp) because Pappalardi's sound came entirely from overdriven tube amps and 15\" speakers with no clean DI."
      }
    },
    "quickDial": [
      {
        "section": "Interface",
        "parameter": "Scarlett Solo input",
        "value": "INST mode on",
        "why": "Sets the high-impedance instrument input for electric bass."
      },
      {
        "section": "Interface",
        "parameter": "Scarlett Solo Gain",
        "knob": {
          "unit": "clock",
          "from": 10,
          "to": 12
        },
        "detail": "Halo stays green, especially on the hot StingRay",
        "why": "Leaves clean converter headroom so distortion comes from the amp sim, not interface clipping."
      },
      {
        "section": "Interface",
        "parameter": "Scarlett Solo Air",
        "value": "Off",
        "why": "Keeps harsh high-frequency sheen off the overdrive."
      },
      {
        "section": "Mix",
        "parameter": "Pan",
        "value": "Center",
        "why": "Locks the bass in the center with the kick drums under Leslie West's guitar."
      }
    ],
    "altAmp": {
      "name": "Roland DB-500",
      "rows": [
        {
          "parameter": "MANUAL button & Input",
          "value": "MANUAL lit; LOW jack for StingRay, HIGH for passive Fenders"
        },
        {
          "parameter": "TYPE switch",
          "value": "Tube Drive"
        },
        {
          "parameter": "GAIN",
          "value": "Cranked for sustained COSM tube overdrive",
          "knob": {
            "unit": "ten",
            "from": 8,
            "to": 9
          }
        },
        {
          "parameter": "SHAPE switch",
          "value": "On (emulates a 15\" speaker's mid/high response)"
        },
        {
          "parameter": "BASS",
          "value": "Cut to keep the overdriven neck pickup tight",
          "knob": {
            "unit": "ten",
            "from": 2,
            "to": 3
          }
        },
        {
          "parameter": "MIDDLE LEVEL & FREQUENCY",
          "value": "Boosted around center frequency for vocal bark",
          "knob": {
            "unit": "ten",
            "from": 7,
            "to": 8
          }
        },
        {
          "parameter": "TREBLE",
          "value": "Pushed high for bite and harmonic snarl",
          "knob": {
            "unit": "ten",
            "from": 8,
            "to": 9
          }
        },
        {
          "parameter": "COMPRESSION",
          "value": "Light tube-style compression",
          "knob": {
            "unit": "ten",
            "from": 3,
            "to": 4
          }
        },
        {
          "parameter": "D-CHORUS INTENSITY",
          "value": "Off"
        }
      ]
    },
    "sources": [
      {
        "title": "Mix: Classic Tracks – Mountain's \"Mississippi Queen\" (Record Plant NYC, Bob d'Orleans, live basic tracks)",
        "url": "https://www.mixonline.com/recording/classic-tracks/classic-tracks-mountains-mississippi-queen-372638"
      },
      {
        "title": "Sounds (Nov 20, 1971): Felix Pappalardi interview (\"amp's always on 10, bass is completely off and treble is always full, conture's completely full\")",
        "url": "https://geirmykl.wordpress.com/2018/02/11/article-about-felix-pappalardi-mountain-from-sounds-november-20-1971/"
      },
      {
        "title": "Guitar World: Mountain's Felix Pappalardi and Leslie West on \"Mississippi Queen\" (Gibson EB-1 & EB-0, modified Sunn amps)",
        "url": "https://www.guitarworld.com/features/mountain-mississippi-queen-on-TV-1970"
      },
      {
        "title": "MusicRadar: Leslie West on recording \"Mississippi Queen\" for Climbing! (1970)",
        "url": "https://www.musicradar.com/news/mountain-mississippi-queen-leslie-west-interview"
      },
      {
        "title": "Equipboard: Felix Pappalardi (Gibson EB-1, Gibson EB-0, picks)",
        "url": "https://equipboard.com/pros/felix-pappalardi"
      },
      {
        "title": "Roland DB-500 Owner's Manual (Tube Drive mode, 15\" Shape switch, 3-band EQ)",
        "url": "https://www.cosmosmusic.com/upload/board/board_pds_manual/DB-500_e1.pdf"
      }
    ]
  },
  "image": {
    "src": "catalog/images/10fb8ec53b7dfb60ae38983bc007f8aa07ef2b29.webp",
    "source": "iTunes",
    "sourceUrl": "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/4a/d1/69/4ad169cb-96d8-3143-1d32-8a169d633f07/196292512618.jpg/1200x1200bb.jpg",
    "width": 1200,
    "height": 1200
  }
}
```

### Tone result schema (bass)

```json
{"type":"object","required":["song","artist","tuning","summary","setup","bassSettings","garageband","quickDial","sources"],"properties":{"song":{"type":"string"},"artist":{"type":"string"},"tuning":{"type":"string","description":"Tuning of the bass on the recording, with note names, e.g. 'Standard (E A D G)', 'Half-step down (Eb Ab Db Gb)', 'Drop D (D A D G)'. Default to 'Standard (E A D G)' unless another tuning is well known for this song."},"tuningSource":{"type":"integer","minimum":1,"description":"ONLY if a cited source (tab, transcription, interview) states this song's tuning: its 1-based index in `sources`. Omit when guessed."},"summary":{"type":"string","description":"1-2 sentences describing the recorded tone. No disclaimers here."},"caveat":{"type":"string","description":"One short sentence if settings are inferred rather than documented."},"setup":{"type":"object","description":"Every field is required and must be a non-empty sentence.","required":["bestBass","pickupsAndTone","dampingAndTechnique"],"properties":{"bestBass":{"type":"string","minLength":1,"description":"Which ONE of the user's owned basses to play, by number and name, plus a short reason."},"pickupsAndTone":{"type":"string","minLength":1},"dampingAndTechnique":{"type":"string","minLength":1},"bestBassSource":{"type":"integer","minimum":1,"description":"ONLY if a cited source says the artist used this kind of bass on this song or era: its 1-based index in `sources`."}}},"quickDial":{"type":"array","description":"Only settings that are NOT on the Bass Amp Designer: the audio interface input gain (section 'Interface'), and extras like panning (section 'Mix'). Never repeat amp, EQ or compressor settings here.","items":{"type":"object","required":["section","parameter","why"],"properties":{"section":{"type":"string"},"parameter":{"type":"string"},"value":{"type":"string","description":"Non-rotary settings only (model/cab, ratio, blend). Max ~8 words. OMIT when knob is set."},"detail":{"type":"string","description":"Optional qualifier, max ~8 words."},"why":{"type":"string","description":"One short sentence."},"knob":{"type":"object","description":"Use for every rotary control instead of writing the position in text. unit 'clock' = hours 1-12 (7 o'clock is minimum, 12 is center, 5 is maximum); unit 'ten' = printed 0-10 scale. Use the unit the source or knob uses. from === to for a single point. Put any extra info (frequency, switches) in detail.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"source":{"type":"integer","minimum":1,"description":"ONLY if a cited source states this specific setting or fact: its 1-based index in `sources`. Omit when the setting is inferred."}}}},"bassSettings":{"type":"array","description":"One entry for EVERY bass the user owns, best match first (the one in setup.bestBass), so whichever bass they pick up they can dial it in.","items":{"type":"object","required":["bass","fit","controls"],"properties":{"bass":{"type":"string","description":"The bass's name exactly as in the user's list, without the number."},"fit":{"type":"string","description":"One short sentence: how close this bass gets to the recorded tone."},"controls":{"type":"array","description":"Every control on this bass, using the exact control names listed for it.","items":{"type":"object","required":["control","why"],"properties":{"control":{"type":"string","description":"Exact control name from the bass's list."},"knob":{"type":"object","description":"For knobs: unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"position":{"type":"integer","minimum":1,"description":"For selectors: 1-based position."},"value":{"type":"string","description":"Only for something that is neither a knob nor a selector position. Max ~6 words."},"why":{"type":"string","description":"One short sentence."},"source":{"type":"integer","minimum":1,"description":"ONLY if a cited source states this specific setting or fact: its 1-based index in `sources`. Omit when the setting is inferred."}}}}}}},"garageband":{"type":"object","description":"Settings for GarageBand's Bass Amp Designer plug-in, control by control as they appear on its faceplate. Set every control you have an opinion on; omit ones to leave at the preset.","required":["amp","cabinet","mic","eq","compressor","why"],"properties":{"amp":{"type":"string","enum":["Classic Amp","Modern Amp","Flip Top Amp"],"description":"Classic Amp = 1969 300 W tube head (SVT-style); Flip Top Amp = 1960 tube combo (B-15-style); Modern Amp = 1989 360 W 12-tube head."},"cabinet":{"type":"string","enum":["Classic 8x10\"","Flip Top 1x15\"","Modern 1x15\"","Modern 1x10\"","Modern 1x6\"","Modern 3 Way","Direct (PowerAmp Out)","Direct (PreAmp Out)"]},"mic":{"type":"string","enum":["Condenser 87","Dynamic 20","Dynamic 421"],"description":"Condenser 87 = transparent, balanced; Dynamic 20 = brighter, lower mids rolled off; Dynamic 421 = wide range, slight treble lift."},"channel":{"type":"string","enum":["I","II"],"description":"I = active basses (0 dB); II = passive basses (-15 dB)."},"bright":{"type":"boolean","description":"Bright switch: adds highs and upper mids."},"gain":{"type":"object","description":"GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"eq":{"type":"object","required":["on"],"properties":{"on":{"type":"boolean"},"bass":{"type":"object","description":"GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"mid":{"type":"object","description":"GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"treble":{"type":"object","description":"GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"low":{"type":"boolean","description":"Low switch (alters the Bass knob's voicing; Apple doesn't document how). Omit unless a source says how it sounds."},"midFreq":{"type":"integer","enum":[1,2,3],"description":"1·2·3 switch selecting the Mid knob's frequency, low to high. Omit if unsure."},"high":{"type":"boolean","description":"High switch (alters the Treble knob's voicing; Apple doesn't document how). Omit unless a source says how it sounds."}}},"graphicEq":{"type":"object","description":"7-band graphic EQ on the grille. bands = dB boost/cut for 40, 100, 250, 625, 1560, 3900, 6600 Hz, 0 = flat, keep within ±12.","required":["on"],"properties":{"on":{"type":"boolean"},"position":{"type":"string","enum":["pre","post"],"description":"Before or after the compressor."},"bands":{"type":"array","items":{"type":"number"},"minItems":7,"maxItems":7}}},"compressor":{"type":"object","required":["on"],"properties":{"on":{"type":"boolean"},"comp":{"type":"object","description":"GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"gain":{"type":"object","description":"GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"mode":{"type":"string","enum":["soft","hard"],"description":"hard = firmer level control; soft = slow attack, longer sustain."}}},"master":{"type":"object","description":"GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"directBox":{"type":"number","description":"Amp ↔ Direct Box blend slider: 0 = all amp, 100 = all direct box."},"di":{"type":"object","description":"The Direct Box page. Set it whenever directBox > 0.","properties":{"boost":{"type":"object","description":"Boost knob (D.I. input gain), read 0-10.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"hfCut":{"type":"boolean","description":"HF Cut button: high-frequency cut to reduce noise."},"toneOn":{"type":"boolean","description":"Tone ON button: enables the Tone shape knob."},"tone":{"type":"integer","enum":[1,2,3,4,5,6],"description":"Tone shape: 1 = -6 dB scoop around 800 Hz; 2 = deep -24 dB notch at 800 Hz; 3 = -3 dB scoop around 800-1200 Hz; 4 = -3 dB dip around 8 kHz, slight lows lift, +3 dB above 10 kHz; 5 = low cut ramping up to +3 dB at ~900 Hz; 6 = like 5 plus a ~6 dB top roll-off."}}},"documented":{"type":"object","description":"ONLY for controls whose setting a cited source states (rare: the original sessions predate GarageBand, so a source must describe the matching gear or setting): control -> 1-based index in `sources`. Omit everything inferred.","properties":{"amp":{"type":"integer","minimum":1},"cabinet":{"type":"integer","minimum":1},"mic":{"type":"integer","minimum":1},"channel":{"type":"integer","minimum":1},"bright":{"type":"integer","minimum":1},"gain":{"type":"integer","minimum":1},"eq":{"type":"integer","minimum":1},"bass":{"type":"integer","minimum":1},"mid":{"type":"integer","minimum":1},"treble":{"type":"integer","minimum":1},"low":{"type":"integer","minimum":1},"midFreq":{"type":"integer","minimum":1},"high":{"type":"integer","minimum":1},"graphicEq":{"type":"integer","minimum":1},"compressor":{"type":"integer","minimum":1},"comp":{"type":"integer","minimum":1},"compGain":{"type":"integer","minimum":1},"compMode":{"type":"integer","minimum":1},"master":{"type":"integer","minimum":1},"blend":{"type":"integer","minimum":1},"diBoost":{"type":"integer","minimum":1},"diHfCut":{"type":"integer","minimum":1},"diTone":{"type":"integer","minimum":1}}},"why":{"type":"object","description":"One short sentence per control you set, keyed by control.","properties":{"amp":{"type":"string","description":"One short sentence."},"cabinet":{"type":"string","description":"One short sentence."},"mic":{"type":"string","description":"One short sentence."},"channel":{"type":"string","description":"One short sentence."},"bright":{"type":"string","description":"One short sentence."},"gain":{"type":"string","description":"One short sentence."},"eq":{"type":"string","description":"One short sentence."},"bass":{"type":"string","description":"One short sentence."},"mid":{"type":"string","description":"One short sentence."},"treble":{"type":"string","description":"One short sentence."},"low":{"type":"string","description":"One short sentence."},"midFreq":{"type":"string","description":"One short sentence."},"high":{"type":"string","description":"One short sentence."},"graphicEq":{"type":"string","description":"One short sentence."},"compressor":{"type":"string","description":"One short sentence."},"comp":{"type":"string","description":"One short sentence."},"compGain":{"type":"string","description":"One short sentence."},"compMode":{"type":"string","description":"One short sentence."},"master":{"type":"string","description":"One short sentence."},"blend":{"type":"string","description":"One short sentence."},"diBoost":{"type":"string","description":"One short sentence."},"diHfCut":{"type":"string","description":"One short sentence."},"diTone":{"type":"string","description":"One short sentence."}}}}},"altAmp":{"type":"object","description":"Settings for the user's alternate amp, if given.","required":["name","rows"],"properties":{"name":{"type":"string"},"caveat":{"type":"string"},"rows":{"type":"array","items":{"type":"object","required":["parameter","value"],"properties":{"parameter":{"type":"string"},"value":{"type":"string"},"knob":{"type":"object","description":"Use for every rotary control instead of writing the position in text. unit 'clock' = hours 1-12 (7 o'clock is minimum, 12 is center, 5 is maximum); unit 'ten' = printed 0-10 scale. Use the unit the source or knob uses. from === to for a single point. Put any extra info (frequency, switches) in detail.","required":["unit","from","to"],"properties":{"unit":{"type":"string","enum":["ten","clock"]},"from":{"type":"number"},"to":{"type":"number"}}},"source":{"type":"integer","minimum":1,"description":"ONLY if a cited source states this specific setting or fact: its 1-based index in `sources`. Omit when the setting is inferred."}}}}}},"sources":{"type":"array","items":{"type":"object","required":["title","url"],"properties":{"title":{"type":"string"},"url":{"type":"string"}}}},"realRig":{"type":"array","description":"Optional. The gear the part was recorded with, in signal order. `gear` is one of 'fuzz-face-silicon', 'hiwatt-dr103', 'hiwatt-fane-4x12' (curated NAM captures), or plain text for anything else.","items":{"type":"object","required":["gear"],"properties":{"gear":{"type":"string"},"why":{"type":"string"},"source":{"type":"integer","minimum":1}}}}}}
```

## 8. Request

_The owner's request follows this brief._
