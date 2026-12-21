/**
 * The research brief: one Markdown prompt that any chat agent can read to extend Tone Jones. It says
 * what the app stores, lists the owner's gear and saved tones, and asks for the answer as a change set
 * (`tonejones.changes`) that `npm run apply` (.cursor/skills/tone-jones-import/scripts/apply.ts) validates and saves.
 *
 * Built in the browser (the Ask AI dialog) and by scripts/export-agent-kit.ts, which writes the public
 * copies under web/public/agent/. Every list in it (parts, control layouts, instrument fields, GarageBand
 * menus, tone schemas) is read from the registries the app itself uses, so the brief can't drift from
 * the code. Pure: no Node or browser APIs.
 *
 * Nothing secret goes in: entries come from the catalog or the cache with pasted context reduced to text,
 * gear is the instrument list, and no environment variable is ever read here.
 */
import { submitTool } from "../server/tone-spec.js";
import { INSTRUMENT_FIELDS, RIG_FIELDS, CUSTOM_LAYOUT, type Gear } from "./gear.js";
import { LAYOUTS } from "./instruments.js";
import { FAMILIES, PARTS, PART_IDS, instrumentView, partOf, withPart, type Part } from "./parts.js";
import { GB_AMPS, GB_CABINETS, GB_MICS, type CacheEntry, type Source } from "./types.js";
import { AD_AMPS, AD_CABINETS, AD_EQ_TYPES, AD_MICS, AD_REVERBS, PEDALS } from "./garageband-guitar.js";
import { GEAR } from "./captures.js";
import { BODY_SHAPES, BRIDGES, FINISHES, GUARD_MATERIALS, HEADSTOCKS, KNOB_STYLES, PICKGUARD_SHAPES, PICKUP_TYPES } from "./instrument-spec.js";

/** Where the published site lives. Links in the brief point here so they work from any chat. */
export const PUBLIC_SITE = "https://gabemartin.github.io/tone-jones/";
export const REPO_URL = "https://github.com/gabemartin/tone-jones";
export const BRIEF_FORMAT = "tonejones-brief";
export const CHANGES_FORMAT = "tonejones.changes";
export const CHANGES_VERSION = 1;
/** Fewest distinct sources the brief asks for. */
export const MIN_SOURCES = 5;

/** Public paths of the agent kit, relative to PUBLIC_SITE. */
export const KIT = {
  llms: "llms.txt",
  brief: "agent/brief.md",
  dataModel: "agent/data-model.md",
  catalog: "catalog/tones.json",
  song: (key: string) => `agent/songs/${key}.md`,
  toneSchema: (part: Part) => `agent/schema/tone-${part}.json`,
  changesSchema: "agent/schema/changes.json",
  gearSchema: "agent/schema/gear.json",
} as const;

export const publicUrl = (path: string) => `${PUBLIC_SITE}${path}`;

// ---------------------------------------------------------------------------------------------
// Change set: what an agent sends back.
// ---------------------------------------------------------------------------------------------

/** A control layout an agent proposes for an instrument the app has no layout for. */
export interface LayoutProposal {
  label: string;
  controls: { name: string; kind: "knob" | "selector"; hint?: string; labels?: string[] }[];
  note?: string;
}

export type Change =
  | {
      op: "upsertTone";
      request: { song: string; artist: string; part?: Part };
      /** A full tone result for the part, matching agent/schema/tone-<part>.json. Not a diff. */
      result: Record<string, unknown>;
      /** Other useful pages read but not cited; added to the song's source library. */
      library?: Source[];
    }
  | { op: "addInstrument"; instrument: Record<string, string>; layoutProposal?: LayoutProposal; look?: Record<string, unknown> }
  | { op: "updateInstrument"; id: string; set: Record<string, string> }
  | { op: "removeInstrument"; id: string }
  | { op: "setRig"; rig?: string; altAmp?: string }
  | { op: "addGearSet"; id: string; label: string; notes?: string; gear: Gear };

export interface ChangeSet {
  format: typeof CHANGES_FORMAT;
  version: typeof CHANGES_VERSION;
  /** One sentence on what this change set does. */
  summary: string;
  changes: Change[];
}

const str = { type: "string" } as const;
const sourceSchema = { type: "object", required: ["title", "url"], properties: { title: str, url: str } } as const;

/** JSON Schema for one instrument record, built from INSTRUMENT_FIELDS. */
export function instrumentSchema() {
  return {
    type: "object",
    required: ["family", ...INSTRUMENT_FIELDS.filter((f) => f.required || f.requiredWhenNew).map((f) => f.key)],
    properties: {
      id: { type: "string", description: "Short lowercase id, e.g. 'jazzmaster'. Optional on add; generated when missing." },
      family: { type: "string", enum: Object.keys(FAMILIES) },
      ...Object.fromEntries(
        INSTRUMENT_FIELDS.map((f) => [
          f.key,
          {
            type: "string",
            description: [
              f.label,
              f.key === "layout" ? `One of: ${LAYOUTS.map((l) => `'${l.label}'`).join(", ")}, or '${CUSTOM_LAYOUT}' with \`controls\` filled in.` : "",
              f.sound ? "Sent to tone lookups (changes the cache key)." : f.group === "Context" ? "For the owner only; not sent to lookups." : "",
              f.requiredIf ? `Required when ${f.requiredIf.key} is '${f.requiredIf.equals}'.` : "",
            ].filter(Boolean).join(" "),
          },
        ]),
      ),
    },
  };
}

export function gearSchema() {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Tone Jones gear (.cache/gear.json)",
    type: "object",
    required: ["instruments", "rig"],
    properties: {
      instruments: { type: "array", items: instrumentSchema() },
      ...Object.fromEntries(RIG_FIELDS.map((f) => [f.key, { type: "string", description: f.hint ?? f.label }])),
    },
  };
}

export function changesSchema() {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Tone Jones change set",
    type: "object",
    required: ["format", "version", "summary", "changes"],
    properties: {
      format: { const: CHANGES_FORMAT },
      version: { const: CHANGES_VERSION },
      summary: { type: "string", description: "One sentence on what this change set does." },
      changes: {
        type: "array",
        description: "Applied in this order, except that gear operations always run before tones.",
        items: {
          oneOf: [
            {
              type: "object",
              required: ["op", "request", "result"],
              properties: {
                op: { const: "upsertTone" },
                request: {
                  type: "object",
                  required: ["song", "artist"],
                  properties: { song: str, artist: str, part: { type: "string", enum: PART_IDS, description: "Omit for bass." } },
                },
                result: { type: "object", description: `A complete tone result for the part: ${PART_IDS.map((p) => publicUrl(KIT.toneSchema(p))).join(", ")}` },
                library: { type: "array", items: sourceSchema, description: "Useful pages you read but didn't cite." },
              },
            },
            {
              type: "object",
              required: ["op", "instrument"],
              properties: {
                op: { const: "addInstrument" },
                instrument: instrumentSchema(),
                layoutProposal: {
                  type: "object",
                  description: "Only when no listed control layout fits: the instrument's real knobs and switches, in panel order.",
                  required: ["label", "controls"],
                  properties: {
                    label: str,
                    controls: {
                      type: "array",
                      items: {
                        type: "object",
                        required: ["name", "kind"],
                        properties: { name: str, kind: { enum: ["knob", "selector"] }, hint: str, labels: { type: "array", items: str } },
                      },
                    },
                    note: str,
                  },
                },
                look: { type: "object", description: "Optional diagram spec (see the instrument look catalogs in the brief)." },
              },
            },
            { type: "object", required: ["op", "id", "set"], properties: { op: { const: "updateInstrument" }, id: str, set: { type: "object" } } },
            { type: "object", required: ["op", "id"], properties: { op: { const: "removeInstrument" }, id: str } },
            { type: "object", required: ["op"], properties: { op: { const: "setRig" }, rig: str, altAmp: str } },
            {
              type: "object",
              required: ["op", "id", "label", "gear"],
              properties: { op: { const: "addGearSet" }, id: str, label: str, notes: str, gear: gearSchema() },
            },
          ],
        },
      },
    },
  };
}

/** The rig the part was recorded with. Stored on results (ToneResult.realRig) but not asked for by the API's tool yet. */
const REAL_RIG_SCHEMA = {
  type: "array",
  description: `Optional. The gear the part was recorded with, in signal order. \`gear\` is one of ${Object.keys(GEAR).map((g) => `'${g}'`).join(", ")} (curated NAM captures), or plain text for anything else.`,
  items: {
    type: "object",
    required: ["gear"],
    properties: { gear: { type: "string" }, why: { type: "string" }, source: { type: "integer", minimum: 1 } },
  },
} as const;

/** The API's submit-tool schema for a part, plus the optional fields results may carry. */
export function toneInputSchema(part: Part) {
  const schema = submitTool(part).input_schema as { properties: Record<string, unknown> };
  return { ...schema, properties: { ...schema.properties, realRig: REAL_RIG_SCHEMA } };
}

export const toneSchema = (part: Part) => ({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: `Tone Jones ${PARTS[part].toneNoun} tone result`,
  ...toneInputSchema(part),
});

// ---------------------------------------------------------------------------------------------
// Brief text.
// ---------------------------------------------------------------------------------------------

const json = (v: unknown, indent?: number) => JSON.stringify(v, null, indent);
const fence = (lang: string, body: string) => `\`\`\`${lang}\n${body}\n\`\`\``;
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
const table = (head: string[], rows: string[][]) =>
  [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n");

/** Strip HTML from pasted context so a brief carries the words, not local upload URLs. */
export const htmlToText = (html: string) =>
  html
    .replace(/<img[^>]*>/gi, "[image]")
    .replace(/<\/(p|div|li|h\d|tr)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** An entry as the brief shows it: pasted context as plain text, nothing pointing at this machine. */
export function publicEntry(entry: CacheEntry): CacheEntry {
  const { context, ...request } = entry.request;
  const text = context ? htmlToText(context) : "";
  const { part: _part, ...result } = entry.result;
  const image = entry.image && { ...entry.image, src: entry.image.src.replace(/^\/api\/uploads\//, "catalog/images/") };
  return { ...entry, request: { ...request, ...(text ? { context: text.slice(0, 4000) } : {}) }, result, ...(image ? { image } : {}) };
}

/** "1 Fender Jazz Bass (rounds): because…" → "Fender Jazz Bass". */
const bestName = (entry: CacheEntry) => {
  const best = instrumentView(withPart(entry).result).best.replace(/^[\s\d.)#–—-]+/, "");
  return best.split(/\s*(?:[:(,;]|\.\s|\s[–—-]\s)/)[0].trim() || "—";
};

/** Cited sources first, then the rest of the song's library. */
export const cachedSources = (entry: CacheEntry) => {
  const cited = entry.result.sources ?? [];
  const seen = new Set(cited.map((s) => s.url));
  return { cited, uncited: (entry.library ?? []).filter((s) => !seen.has(s.url)) };
};

function introSection(focus?: CacheEntry) {
  return `You're helping the owner of **Tone Jones**, a personal app that works out how a recorded bass or guitar part was played and translates it into settings for the owner's own instruments, audio interface, GarageBand and practice amp. Every setting is marked documented (a source states it) or inferred (a starting point to adjust by ear).

This brief has everything you need: how to research, the exact answer format, how Tone Jones stores data, the owner's gear${focus ? `, the saved tone for "${focus.request.song}"` : ""} and every saved tone. **The owner's request is at the end.** Follow it within the rules below.`;
}

function researchSection() {
  return `## 1. How to research

- **Use at least ${MIN_SOURCES} distinct sources.** A source counts if you opened it or saw it in a search result in this conversation, or if it's listed in this brief as a cached source. Cached sources count toward the ${MIN_SOURCES}; reopen them if you can. Several pages on one site count once.
- **If you can't browse the web, say so in your first line.** Then use only the cached sources, mark everything else inferred, and say how many sources you actually have. Don't pad the list.
- **Rank sources.** (1) The player, producer or engineer in an interview, liner notes or a gear rundown about this song or session. (2) Album credits (AllMusic, Discogs, Wikipedia) for who played, where and with whom. (3) Dated photos and fan archives for era gear. (4) Gear aggregators (Equipboard) and AI tone sites are leads only, never the only support for a documented setting.
- **Confirm who played the part on the recording first.** Session players are common, and the touring player is often wrong for the record.
- **Documented vs inferred.** Mark a setting documented (give it the source's number) only when a source states that specific fact for this song, session or era. Everything else is inferred, and inferred is fine. Never upgrade a guess.
- **Keep saved answers stable.** When you extend a saved tone, keep the best instrument and every setting unless a source you cite contradicts it. "Different but equally plausible" is not a reason to change. Tone Jones enforces this: on import, an uncited change is reverted.
- **Tuning.** Don't spend research on it. Keep the saved tuning, or standard for a new song, unless a tone source states otherwise.
- **Recommend only the owner's gear.** If the record used something they don't own, pick the closest instrument they have and say what it stands in for.
- Never invent or reconstruct a URL. Quote briefly; don't reproduce articles.`;
}

function answerSection() {
  const ops = table(
    ["Request", "op", "What to send"],
    [
      ["Extend, correct or re-source a saved tone", "`upsertTone`", "Same song, artist and part as the saved entry. Send the full result (start from the saved one in this brief), not a diff. Keep uncited settings as they are."],
      ["Add a new song or part", "`upsertTone`", `A full result matching the tone schema for that part. Settings for every one of the owner's instruments of that family.`],
      ["Add an instrument (guitar, bass)", "`addInstrument`", "An instrument record. Use a listed control layout when one fits; otherwise `layout: \"custom\"` with `controls` described, plus a `layoutProposal`. Optional `look` for the diagram."],
      ["Edit or remove an instrument", "`updateInstrument` / `removeInstrument`", "The instrument's `id` from the gear list, and only the fields to change."],
      ["Change the rig or the alternate amp", "`setRig`", "`rig` and/or `altAmp`."],
      ["A different set of gear (another rig, a live setup, a friend's gear)", "`addGearSet`", "A complete gear object with its own `id` and `label`. It's saved alongside the current gear and doesn't replace it until the owner switches."],
      ["A question only", "none", "Answer and sources; no change set."],
    ],
  );
  const example: ChangeSet = {
    format: CHANGES_FORMAT,
    version: CHANGES_VERSION,
    summary: "Add a Fender Jazzmaster and set the alternate amp.",
    changes: [
      { op: "addInstrument", instrument: { family: "guitar", make: "Fender", model: "Jazzmaster", pickups: "two wide single-coils", layout: CUSTOM_LAYOUT, controls: "volume, tone, 3-way toggle, rhythm circuit switch with its own volume and tone rollers", strings: "nickel 10–46", scale: '25.5" scale, rosewood board' } },
      { op: "setRig", altAmp: "Roland DB-500" },
    ],
  };
  return `## 2. What to send back

1. **Answer.** A few plain sentences: what you found, and what changes.
2. **Sources.** A numbered list: title, URL and the fact each one supports. Mark cached ones "(cached)". At least ${MIN_SOURCES}.
3. **Change set.** Exactly one fenced \`json\` block in the format below, unless the request is only a question. The owner pastes your whole reply into Claude Code or Cursor in the Tone Jones repo, which validates it before anything is saved, so stick to the schemas.

### Change set (\`${CHANGES_FORMAT}\` v${CHANGES_VERSION})

${ops}

Rules:
- Gear operations run before tones. A tone must give settings for every instrument of its family the owner has after the change set's gear operations, best match first.
- In a tone result, \`sources\` lists what you cite; every \`source\`/\`documented\` index is 1-based into it. Put other useful pages you read in the change's \`library\`, so the song's source library grows.
- Control names, GarageBand menu names and pedal names must match the lists in this brief exactly.
- Knobs are \`{ "unit": "ten" | "clock", "from": n, "to": n }\`: \`ten\` is a printed 0–10 scale, \`clock\` is hours 1–12 (7 = minimum, 12 = center, 5 = maximum). GarageBand knobs use \`ten\`.

Schemas: change set ${publicUrl(KIT.changesSchema)} · tone results ${PART_IDS.map((p) => `${PARTS[p].label.toLowerCase()} ${publicUrl(KIT.toneSchema(p))}`).join(" · ")} · gear ${publicUrl(KIT.gearSchema)}

Example (shape only):

${fence("json", json(example, 2))}`;
}

/** How the app stores data. Also published on its own as agent/data-model.md and docs/data-model.md. */
export function dataModelSection(heading = "## 3. How Tone Jones stores data") {
  const files = table(
    ["Where", "What", "Shape"],
    [
      ["`.cache/gear.json`", "The owner's instruments and rig, edited in **My gear**. Falls back to `shared/default-gear.ts`.", "`Gear`"],
      ["`.cache/gear-sets/<id>.json`", "Other gear sets saved from change sets. Switch with `npm run apply -- --use-gear-set <id>`.", "`Gear` + `label`"],
      ["`.cache/tones/<key>.json`", "One saved tone per song, part and gear.", "`CacheEntry`"],
      ["`.cache/uploads/<sha1>.webp`", "Cover art and images pasted into a song's context.", "image"],
      ["`.cache/drafts/`", "Scratch space for in-editor imports and applied change sets.", "JSON"],
      ["`fixtures/*.json`", "Seed tones, copied into `.cache/tones` when the server starts.", "`CacheEntry`"],
      ["`web/public/catalog/tones.json`", "The published catalog: every tone, pasted context removed. Made by `npm run export:catalog`.", "`CacheEntry[]`"],
      ["`web/public/agent/`, `llms.txt`", "The research brief, per-song briefs, the data model and JSON Schemas. Made by `npm run export:agent`.", "Markdown, JSON"],
      ["`shared/*.ts`", "Registries the app reads: parts, control layouts, instrument fields, GarageBand menus, instrument looks.", "code"],
    ],
  );
  return `${heading}

Tone Jones has no database. Everything is a JSON file, and the public site is a read-only copy. The app runs on the owner's computer; nothing is stored online except the published catalog.

${files}

How a tone is keyed:

${fence(
  "text",
  `Gear (.cache/gear.json)              { instruments: Instrument[], rig, altAmp? }
  │ toGearProfile(): one line per instrument, sound fields only
  ▼                                  "Fender Jazz Bass: two single-coil pickups, roundwound 45–105"
GearProfile                          { basses: string[], guitars: string[], rig, altAmp? }
  │
ToneRequest                          { song, artist, part?, gear: GearProfile, context? }
  │ cacheKey() = artist -- song [-- part] -- sha1(that family's gear + rig)[0:8]
  ▼                                  eagles--witchy-woman--3bf89146 · mountain--mississippi-queen--lead--62b932ad
CacheEntry (.cache/tones/<key>.json) { key, createdAt, request, result: ToneResult, image?, library? }`,
)}

- **Parts and families.** A part (${PART_IDS.join(", ")}) belongs to a family (${Object.keys(FAMILIES).join(", ")}). The family decides which gear list it uses, which field names its result has and which GarageBand plug-ins it's dialed in on. Bass entries have no \`part\` field.
- **Keys follow the gear.** Bass keys hash the basses, rig and alternate amp; guitar keys hash the guitars and rig. Editing an instrument's sound fields gives new keys. The next lookup carries the old answer over as its baseline, then replaces it, keeping its image and source library. Finish and year never change a key.
- **Sources.** \`result.sources\` is what the answer cites; every \`source\` and \`documented\` index points into it, 1-based. \`library\` is every source any lookup of that song has found, cited or not (the cached articles). Refresh hands the library to the next lookup so it searches for new sources.
- **Stability.** A refresh keeps the previous answer and only takes changes that cite a source (\`server/stabilize.ts\`).

Types (authoritative versions: \`shared/types.ts\`, \`shared/gear.ts\`, \`shared/knob.ts\`):

${fence(
  "ts",
  `interface Gear { instruments: Instrument[]; rig: string; altAmp?: string }
interface Instrument {
  id: string; family: ${Object.keys(FAMILIES).map((f) => `"${f}"`).join(" | ")};
  ${INSTRUMENT_FIELDS.map((f) => `${f.key}${f.required ? "" : "?"}: string;`).join(" ")}
}
interface CacheEntry { key: string; createdAt: string; request: ToneRequest; result: ToneResult; image?: SongImage; library?: Source[] }
interface ToneRequest { song: string; artist: string; part?: ${PART_IDS.filter((p) => p !== "bass").map((p) => `"${p}"`).join(" | ")}; gear: GearProfile; context?: string }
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
interface Source { title: string; url: string }`,
)}`;
}

function referenceSection() {
  const parts = table(
    ["Part", "Family", "Result fields", "GarageBand", "Focus"],
    PART_IDS.map((id) => {
      const p = PARTS[id];
      const f = FAMILIES[p.family];
      return [`\`${id}\``, f.noun, `\`${f.keys.settings}\`, \`setup.${f.keys.best}\`, \`setup.${f.keys.technique}\``, f.plugins.join(" + "), p.focus || `the ${p.toneNoun} part`];
    }),
  );
  const layouts = table(
    ["Layout", "Family", "Controls (exact names)", "Note"],
    LAYOUTS.map((l) => [
      `\`${l.label}\``,
      l.family,
      l.controls.map((c) => (c.kind === "selector" ? `${c.name} (${c.labels!.map((x, i) => `${i + 1} = ${x}`).join(", ")})` : `${c.name} (${c.hint})`)).join("; "),
      l.note ?? "",
    ]),
  );
  const fields = table(
    ["Field", "Label", "Required", "Sent to lookups"],
    INSTRUMENT_FIELDS.map((f) => [
      `\`${f.key}\``,
      f.label,
      f.required ? "yes" : f.requiredWhenNew ? "for new instruments" : f.requiredIf ? `when ${f.requiredIf.key} = ${f.requiredIf.equals}` : "no",
      f.sound ? "yes" : f.key === "make" || f.key === "model" ? "as the name" : "no",
    ]),
  );
  const keysOf = (o: Record<string, unknown>) => Object.keys(o).map((k) => `\`${k}\``).join(", ");
  return `## 4. Reference

### Parts

${parts}

### Control layouts

Each instrument record names one of these in \`layout\`, or \`${CUSTOM_LAYOUT}\` with its controls described.

${layouts}

### Instrument fields

${fields}

### GarageBand menus (use these names exactly)

- **Bass Amp Designer** amps: ${GB_AMPS.join(", ")}. Cabinets: ${GB_CABINETS.join(", ")}. Mics: ${GB_MICS.join(", ")}.
- **Amp Designer** (guitar) amps: ${AD_AMPS.join(", ")}. Cabinets: ${AD_CABINETS.join(", ")}. EQ types: ${AD_EQ_TYPES.join(", ")}. Mics: ${AD_MICS.join(", ")}. Reverbs: ${AD_REVERBS.join(", ")}.
- **Pedalboard** (guitar): ${Object.entries(PEDALS).map(([group, names]) => `${group}: ${names.join(", ")}`).join("; ")}.

### Recording rig (optional \`realRig\` on a tone)

The original gear in signal order, which the app matches to curated Neural Amp Modeler captures. Use one of these ids where it fits, otherwise plain text: ${Object.entries(GEAR).map(([id, g]) => `\`${id}\` (${g.name})`).join(", ")}.

### Instrument look catalogs (optional \`look\` on \`addInstrument\`)

The app draws each instrument as a diagram, not a realistic body. A look picks from: body ${keysOf(BODY_SHAPES)}; pickguard ${keysOf(PICKGUARD_SHAPES)} in ${keysOf(GUARD_MATERIALS)}; finish ${keysOf(FINISHES)} or \`{ "label", "kind": "solid", "color": "#hex" }\`; headstock ${keysOf(HEADSTOCKS)}; pickup types ${keysOf(PICKUP_TYPES)} at neck, middle or bridge; bridge ${keysOf(BRIDGES)}; knobs ${keysOf(KNOB_STYLES)}. Shape: \`shared/instrument-spec.ts\` (\`InstrumentSpec\`).`;
}

function gearSection(gear: Gear) {
  const rows = gear.instruments.map((i) => [
    `\`${i.id}\``,
    i.family,
    `${i.make} ${i.model}`,
    i.layout,
    [i.pickups, i.strings, i.scale, i.electronics, i.setup, i.notes].filter((s) => s?.trim()).join("; "),
  ]);
  return `## 5. The owner's gear

Rig: ${gear.rig}${gear.altAmp ? `. Alternate amp (bass tones also get settings for it): ${gear.altAmp}` : ""}.

${table(["id", "Family", "Instrument", "Layout", "Sound"], rows)}

As stored in \`.cache/gear.json\`:

${fence("json", json(gear, 2))}`;
}

function catalogSection(entries: CacheEntry[], focusKey?: string) {
  const ordered = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rows = ordered.map((e, i) => {
    const { cited, uncited } = cachedSources(e);
    return [
      String(i + 1).padStart(4, "0"),
      `${e.request.song}${e.key === focusKey ? " **(focus)**" : ""}`,
      e.request.artist,
      partOf(e.request),
      bestName(e),
      e.result.tuning ?? "",
      `${cited.length} + ${uncited.length}`,
      `\`${e.key}\``,
    ];
  });
  return `## 6. Saved tones (${entries.length})

Sources column: cited + other cached. Full entries: ${publicUrl(KIT.catalog)}. One song's brief: ${publicUrl(KIT.song("<key>"))}. A song in the app: ${PUBLIC_SITE}#/song/<key>.

${table(["#", "Song", "Artist", "Part", "Best instrument", "Tuning", "Sources", "Key"], rows)}`;
}

function focusSection(entry: CacheEntry) {
  const part = partOf(entry.request);
  const { cited, uncited } = cachedSources(entry);
  const list = (sources: Source[], numbered: boolean) => sources.map((s, i) => `${numbered ? `${i + 1}.` : "-"} ${s.title}: ${s.url}`).join("\n");
  return `## 7. Focus: "${entry.request.song}" by ${entry.request.artist} (${PARTS[part].label.toLowerCase()})

Saved ${entry.createdAt.slice(0, 10)} as \`${entry.key}\`. App page: ${PUBLIC_SITE}#/song/${entry.key}

### Cached sources (count toward the ${MIN_SOURCES})

Cited by the saved answer (the numbers its \`source\` indexes use):
${cited.length ? list(cited, true) : "(none)"}
${uncited.length ? `\nFound by earlier lookups, not cited yet (add one to \`sources\` to cite it):\n${list(uncited, false)}\n` : ""}
### Saved entry

To extend it, send an \`upsertTone\` with this \`request\` (song, artist, part) and a full \`result\` built from this one: keep its settings and sources, change only what a cited source supports, and append new sources after the existing ones so the old indexes stay valid.

${fence("json", json(publicEntry(entry), 2))}

### Tone result schema (${part})

${fence("json", json(toneInputSchema(part)))}`;
}

function requestSection(n: number, request?: string) {
  const text = request?.trim();
  return `## ${n}. Request

${text || "_The owner's request follows this brief._"}`;
}

export interface BriefOptions {
  entries: CacheEntry[];
  gear: Gear;
  /** A saved tone to put in focus: its full entry, cached sources and schema go in the brief. */
  focus?: CacheEntry | null;
  /** The owner's request, put at the end. Omit to leave room to paste one. */
  request?: string;
}

/** The whole brief as Markdown. */
export function buildBrief({ entries, gear, focus, request }: BriefOptions): string {
  const asOf = entries.reduce((max, e) => (e.createdAt > max ? e.createdAt : max), "").slice(0, 10) || "empty";
  const url = publicUrl(focus ? KIT.song(focus.key) : KIT.brief);
  return [
    `# Tone Jones research brief${focus ? `: ${focus.request.song}` : ""}`,
    `<!-- ${BRIEF_FORMAT} v${CHANGES_VERSION} · data as of ${asOf} · ${url} · source ${REPO_URL} -->`,
    introSection(focus ?? undefined),
    researchSection(),
    answerSection(),
    dataModelSection(),
    referenceSection(),
    gearSection(gear),
    catalogSection(entries, focus?.key),
    ...(focus ? [focusSection(focus)] : []),
    requestSection(focus ? 8 : 7, request),
  ].join("\n\n") + "\n";
}

/** llms.txt: the standard entry point an agent looks for at a site's root. */
export function llmsTxt(entries: CacheEntry[]): string {
  const songs = [...entries]
    .sort((a, b) => a.request.artist.localeCompare(b.request.artist) || a.request.song.localeCompare(b.request.song))
    .map((e) => `- [${e.request.song} by ${e.request.artist} (${partOf(e.request)})](${publicUrl(KIT.song(e.key))})`);
  return `# Tone Jones

> A personal catalog of how recorded bass and guitar parts were played, translated into settings for the owner's instruments, GarageBand and amp. Each setting is marked documented (with a source) or inferred.

To research or extend a tone, read the brief first. It explains the data model and asks for answers as a JSON change set the owner can import.

## Start here

- [Research brief](${publicUrl(KIT.brief)}): rules (at least ${MIN_SOURCES} sources), answer format, data model, gear and every saved tone
- [Data model](${publicUrl(KIT.dataModel)}): how Tone Jones stores data
- [Catalog](${publicUrl(KIT.catalog)}): every saved tone as JSON

## Schemas

- [Change set](${publicUrl(KIT.changesSchema)})
${PART_IDS.map((p) => `- [${PARTS[p].label} tone result](${publicUrl(KIT.toneSchema(p))})`).join("\n")}
- [Gear](${publicUrl(KIT.gearSchema)})

## Song briefs

${songs.join("\n")}

## Optional

- [Source code](${REPO_URL}) (MIT)
`;
}

/** Every public agent-kit file, by path under web/public/. */
export function agentKitFiles(entries: CacheEntry[], gear: Gear): Record<string, string> {
  const files: Record<string, string> = {
    [KIT.llms]: llmsTxt(entries),
    [KIT.brief]: buildBrief({ entries, gear }),
    [KIT.dataModel]: `# How Tone Jones stores data\n\n<!-- Generated from shared/agent-brief.ts by npm run export:agent. -->\n\n${dataModelSection("").trim()}\n`,
    [KIT.changesSchema]: `${json(changesSchema(), 2)}\n`,
    [KIT.gearSchema]: `${json(gearSchema(), 2)}\n`,
  };
  for (const part of PART_IDS) files[KIT.toneSchema(part)] = `${json(toneSchema(part), 2)}\n`;
  for (const entry of entries) files[KIT.song(entry.key)] = buildBrief({ entries, gear, focus: entry });
  return files;
}

/** Things that must never be published. Checked on every generated file. */
export const SECRET_PATTERNS: RegExp[] = [/sk-ant-[a-z0-9_-]{8,}/i, /ANTHROPIC_API_KEY\s*=\s*\S/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bgh[pousr]_[A-Za-z0-9]{20,}/];
export const findSecrets = (text: string) => SECRET_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);
