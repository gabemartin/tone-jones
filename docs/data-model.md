# How Tone Jones stores data

<!-- Generated from shared/agent-brief.ts by npm run export:agent. Edit that file, not this one. -->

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
