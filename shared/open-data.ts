/**
 * Tone Jones's open data: the prompt any chat agent can be handed to extend the catalog, and the
 * public files that describe how Tone Jones stores data (llms.txt, the data guide, JSON Schemas).
 *
 * Everything here is built from the app's own definitions (server/tone-spec.ts, shared/parts.ts,
 * shared/gear.ts, shared/instruments.ts), so the prompt and the public schemas can't drift from what
 * the app saves. The web app uses agentPrompt() for the "AI prompt" button; vite.config.ts serves
 * openDataFiles() in dev and writes them into every build.
 */
import { prompt as tonePrompt, submitTool, MAX_SEARCHES, SUBMIT_TOOL_NAME } from "../server/tone-spec.js";
import { CUSTOM_LAYOUT, INSTRUMENT_FIELDS, RIG_FIELDS, toGearProfile, type Gear } from "./gear.js";
import { layoutsOf } from "./instruments.js";
import { DEFAULT_PART, FAMILIES, PART_IDS, PARTS, familyOf, partField, type FamilyId, type Part } from "./parts.js";
import { DEFAULT_SETUP } from "./default-gear.js";

export const SITE_URL = "https://gabemartin.github.io/tone-jones/";
export const REPO_URL = "https://github.com/gabemartin/tone-jones";
/** The fewest sources an answer from the exported prompt should cite. */
export const MIN_SOURCES = 5;

/** Public file paths, relative to the site root. */
export const OPEN_PATHS = {
  llms: "llms.txt",
  guide: "open/DATA.md",
  prompt: "open/prompt.txt",
  index: "open/index.json",
  gear: "open/gear.json",
  catalog: "catalog/tones.json",
  gearSchema: "open/schema/gear.schema.json",
  entrySchema: "open/schema/tone-entry.schema.json",
  resultSchema: (part: Part) => `open/schema/tone-result.${part}.schema.json`,
} as const;

const url = (path: string) => `${SITE_URL}${path}`;
const FAMILY_IDS = Object.keys(FAMILIES) as FamilyId[];
const SCHEMA_DIALECT = "https://json-schema.org/draft/2020-12/schema";

// ---------------------------------------------------------------------------------------------
// JSON Schemas
// ---------------------------------------------------------------------------------------------

/** The tone a song lookup saves (an entry's `result`): exactly the submit tool's input for that part. */
export function resultSchema(part: Part) {
  return {
    $schema: SCHEMA_DIALECT,
    $id: url(OPEN_PATHS.resultSchema(part)),
    title: `Tone Jones ${PARTS[part].toneNoun} tone (a saved entry's result)`,
    description: `The ${SUBMIT_TOOL_NAME} object for the ${part} part. Source indexes are 1-based positions in \`sources\`; a setting with no index is inferred.`,
    ...submitTool(part).input_schema,
  };
}

const layoutText = (family: FamilyId) =>
  layoutsOf(family).map((l) => `${l.label} (${l.controls.map((c) => c.name).join(", ")})`).join("; ");

const placeholderText = (p: (typeof INSTRUMENT_FIELDS)[number]["placeholder"]) =>
  !p ? "" : typeof p === "string" ? p : FAMILY_IDS.map((f) => p[f] && `${f}: "${p[f]}"`).filter(Boolean).join(", ");

/** One instrument in My gear (.cache/gear.json), built from INSTRUMENT_FIELDS. */
export function instrumentSchema() {
  const properties: Record<string, object> = {
    id: { type: "string", pattern: "^[a-z0-9-]+$", description: "Short unique id, lowercase with dashes, e.g. \"sg-special\"." },
    family: { type: "string", enum: FAMILY_IDS, description: "bass or guitar. Decides which parts the instrument is used for." },
  };
  for (const f of INSTRUMENT_FIELDS) {
    const bits = [
      f.label + ".",
      f.hint,
      f.sound ? "Sent to tone lookups (changes that part's cache key)." : f.key === "layout" || f.key === "controls" ? "" : f.group === "Context" ? "For display only; not sent to lookups." : "",
      placeholderText(f.placeholder) && `Example: ${placeholderText(f.placeholder)}.`,
    ].filter(Boolean);
    properties[f.key] =
      f.key === "layout"
        ? {
            type: "string",
            enum: [...layoutsOf().map((l) => l.label), CUSTOM_LAYOUT],
            description: `Control layout. Bass: ${layoutText("bass")}. Guitar: ${layoutText("guitar")}. Use "${CUSTOM_LAYOUT}" when none matches the real knobs and switches, and describe them in \`controls\`.`,
          }
        : { type: "string", description: bits.join(" ") };
  }
  return {
    type: "object",
    required: ["id", "family", ...INSTRUMENT_FIELDS.filter((f) => f.required).map((f) => f.key)],
    properties,
  };
}

/** A whole gear set: what My gear edits and .cache/gear.json stores. */
export function gearSchema() {
  return {
    $schema: SCHEMA_DIALECT,
    $id: url(OPEN_PATHS.gearSchema),
    title: "Tone Jones gear set (My gear, .cache/gear.json)",
    description: "Every instrument plus the rig. Tone Jones uses one gear set at a time; a song looked up with another set is saved under a different key.",
    type: "object",
    required: ["instruments", "rig"],
    properties: {
      instruments: { type: "array", items: instrumentSchema() },
      ...Object.fromEntries(
        RIG_FIELDS.map((f) => [f.key, { type: "string", description: [f.label + ".", f.hint, f.placeholder && `Example: "${placeholderText(f.placeholder)}".`].filter(Boolean).join(" ") }]),
      ),
    },
  };
}

const GEAR_PROFILE_SCHEMA = {
  type: "object",
  description: "The gear as a lookup sends it: one text line per instrument (\"Make Model: pickups, strings, …\"), built from My gear by toGearProfile().",
  required: ["basses", "rig"],
  properties: {
    basses: { type: "array", items: { type: "string" } },
    guitars: { type: "array", items: { type: "string" } },
    rig: { type: "string" },
    altAmp: { type: "string" },
  },
};

const SOURCE_SCHEMA = { type: "object", required: ["title", "url"], properties: { title: { type: "string" }, url: { type: "string" } } };

/** One saved tone: a file in .cache/tones/ and one item of catalog/tones.json. */
export function entrySchema() {
  return {
    $schema: SCHEMA_DIALECT,
    $id: url(OPEN_PATHS.entrySchema),
    title: "Tone Jones saved tone (CacheEntry)",
    description: "One saved tone. Stored as .cache/tones/<key>.json; the public catalog is an array of these.",
    type: "object",
    required: ["key", "createdAt", "request", "result"],
    properties: {
      key: {
        type: "string",
        pattern: "^[a-z0-9-]+$",
        description: "artist-slug--song-slug[--part]--<first 8 hex of a SHA-1 of the gear that part uses>. Bass keys have no part segment.",
      },
      createdAt: { type: "string", format: "date-time" },
      request: {
        type: "object",
        description: "What was asked.",
        required: ["song", "artist", "gear"],
        properties: {
          song: { type: "string" },
          artist: { type: "string" },
          part: { type: "string", enum: PART_IDS, description: `Missing means ${DEFAULT_PART}.` },
          gear: GEAR_PROFILE_SCHEMA,
          context: { type: "string", description: "HTML pasted into Expanded context. Left out of the public catalog." },
        },
      },
      result: {
        description: "The tone, shaped by the request's part.",
        anyOf: PART_IDS.map((p) => ({ $ref: url(OPEN_PATHS.resultSchema(p)) })),
      },
      image: {
        type: "object",
        required: ["src", "source", "sourceUrl"],
        properties: { src: { type: "string" }, source: { type: "string" }, sourceUrl: { type: "string" }, width: { type: "number" }, height: { type: "number" } },
      },
      library: { type: "array", description: "Every source any lookup of this song found, cited or not.", items: SOURCE_SCHEMA },
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The prompt
// ---------------------------------------------------------------------------------------------

export type AskKind = "song" | "instrument" | "gearSet" | "any";

export const ASK_KINDS: { value: AskKind; label: string }[] = [
  { value: "song", label: "Song" },
  { value: "instrument", label: "Instrument" },
  { value: "gearSet", label: "Gear set" },
  { value: "any", label: "Anything" },
];

export interface AskOptions {
  kind: AskKind;
  /** Free text: whatever Gabe wants. Optional; the prompt leaves a slot when it's empty. */
  request?: string;
  /** Song requests only. Blank song or artist become placeholders the agent fills from the request. */
  song?: string;
  artist?: string;
  part?: Part;
  /** The gear set to fit tones to: My gear locally, the default set on the public site. */
  gear?: Gear;
}

const json = (v: unknown) => JSON.stringify(v);
const block = (v: unknown) => "```json\n" + json(v) + "\n```";

const EXAMPLES = [
  `"add Hotel California by the Eagles, lead guitar"`,
  `"add my new Gibson SG Special"`,
  `"make a gear set built around a Höfner violin bass and an Ampeg B-15"`,
];

function requestLine(o: AskOptions, part: Part) {
  const song = o.song?.trim();
  const artist = o.artist?.trim();
  const named = o.kind === "song" && song && artist ? `Add the ${PARTS[part].toneNoun} tone for "${song}" by ${artist}.` : "";
  const text = [named, o.request?.trim()].filter(Boolean).join("\n");
  return text || `(Type the request here, or right after this prompt. Examples: ${EXAMPLES.join(", ")}.)`;
}

const RESEARCH = `## Research rules
- Search the web before you answer. Cite at least ${MIN_SOURCES} distinct sources that you actually opened or saw in search results during this chat. A cached or archived copy of a relevant article counts (Wayback Machine, archive.today, a search engine's cache): cite the copy's URL.
- Never cite a URL from memory. If you can't browse the web, say so in your first line, cite nothing, and mark every setting inferred.
- If fewer than ${MIN_SOURCES} real sources exist, say how many you found. Don't pad the list.
- Rank sources: the player or engineer in an interview, liner notes or session notes; then credits (AllMusic, Discogs, Wikipedia) for who played and where; then dated photos and fan archives; gear aggregators and tone sites only as leads, never the only source for a documented setting.
- Documented means a cited source states that exact fact for this song, era or player: give it that source's 1-based index. Everything else is inferred, and inferred is fine. Never mark something documented to make it look stronger.`;

const STORAGE = `## How Tone Jones stores data
- One saved tone is one JSON file, .cache/tones/<key>.json: { key, createdAt, request, result, image?, library? }.
- key = artist-slug--song-slug[--part]--<8-character hash of the gear that part uses>. Bass keys have no part segment, so the same song with different gear is a separate entry.
- request = what was asked: song, artist, part (missing means bass), gear (one text line per instrument, plus the rig) and pasted context.
- result = the tone: the ${SUBMIT_TOOL_NAME} object for that part.
- library = every source any lookup of that song found, cited or not.
- My gear (.cache/gear.json) = one gear set: { instruments[], rig, altAmp? }.
- Parts: ${PART_IDS.map((p) => `${p} (${PARTS[p].family} family)`).join(", ")}. Bass is dialed in on GarageBand's Bass Amp Designer; guitar parts on Amp Designer and the Pedalboard.
- Public, no login: site ${SITE_URL}, saved tones ${url(OPEN_PATHS.catalog)}, data guide ${url(OPEN_PATHS.guide)}, JSON Schemas listed in ${url(OPEN_PATHS.index)}, code ${REPO_URL}.`;

function songSection(o: AskOptions, gear: Gear, part: Part) {
  const song = o.song?.trim() || "<SONG>";
  const artist = o.artist?.trim() || "<ARTIST>";
  const instructions = tonePrompt({ song, artist, ...partField(part), gear: toGearProfile(gear) });
  const placeholders = song === "<SONG>" || artist === "<ARTIST>" ? " Replace <SONG> and <ARTIST> with the song and artist from my request." : "";
  const others = PART_IDS.filter((p) => p !== part).join(" or ");
  return `## Song tone: ${PARTS[part].label.toLowerCase()} part
These are the same instructions the Tone Jones app sends its own model.${placeholders} If my request names the ${others} part instead, say so first: this prompt carries the ${part} schema.

${instructions.replace(`Finish by calling ${SUBMIT_TOOL_NAME}.`, `Finish by returning the ${SUBMIT_TOOL_NAME} object below.`)}

Use up to ${MAX_SEARCHES} searches if your tool counts them, then read the best pages. The ${MIN_SOURCES}-source minimum above still applies.

Return one JSON object that matches this JSON Schema (the input of ${SUBMIT_TOOL_NAME}). Don't wrap it in key, request or result; Tone Jones adds those when it saves.
${block(submitTool(part).input_schema)}`;
}

function instrumentSection() {
  return `## New instrument
Research the instrument's real specs (the maker's spec sheet or catalog page, then reviews): pickups, every knob and switch, strings, scale and neck, electronics. Return one Instrument object for My gear.
- family: bass or guitar.
- layout: one of these when the knobs and switches match exactly. Bass: ${layoutText("bass")}. Guitar: ${layoutText("guitar")}. Otherwise use "${CUSTOM_LAYOUT}" and list every knob and switch, in order, in \`controls\`.
- Only the sound fields (${INSTRUMENT_FIELDS.filter((f) => f.sound).map((f) => f.key).join(", ")}) reach tone lookups. finish and year are for display.
- Keep each field to a short phrase in the style of the examples in the schema.
Schema:
${block(instrumentSchema())}`;
}

function gearSetSection() {
  return `## Gear set
A gear set is a whole Gear object: every instrument plus the rig (interface into an amp sim) and an optional alternate amp for bass. Tone Jones uses one set at a time; a song looked up with another set is saved under a different key, so sets never overwrite each other's tones. Research every instrument as for a new instrument, and the rig's real controls.
Return { "name": "<short name for this set>", "gear": <Gear> }, where Gear matches this JSON Schema:
${block(gearSchema())}`;
}

/** The prompt the "AI prompt" button copies. Self-contained: no login and no fetch needed. */
export function agentPrompt(o: AskOptions): string {
  const gear = o.gear ?? DEFAULT_SETUP;
  const part = o.part ?? DEFAULT_PART;
  const sections =
    o.kind === "song" ? [songSection(o, gear, part)]
    : o.kind === "instrument" ? [instrumentSection()]
    : o.kind === "gearSet" ? [gearSetSection()]
    : [songSection(o, gear, part), instrumentSection(), gearSetSection()];
  const pick =
    o.kind === "any"
      ? `Decide which kind of request mine is: a song tone, a new instrument, or a gear set. Use the matching section below and return that object. If it's none of these, answer it anyway and use the data model wherever it applies, in the same JSON shapes.`
      : "";
  const myGear = o.kind === "song" ? "" : `## My current gear set\n${block(gear)}`;
  return [
    `# Tone Jones research request

Tone Jones is an open-source app that finds how a bass or guitar part was recorded and turns it into settings for my own instruments, audio interface and GarageBand. Everything you need is in this prompt; you don't need to log in or open any link. The links are there if you want more detail.`,
    `## My request\n${requestLine(o, part)}`,
    pick,
    RESEARCH,
    STORAGE,
    myGear,
    ...sections,
    `## How to answer
1. First, one \`\`\`json block holding only the object. Valid JSON: no comments, no trailing commas, no placeholder text.
2. Then, in plain words: who played the part (for a song), what is documented and what is inferred, and a numbered source list matching \`sources\`, one line each on what that source says.
I'll paste the JSON straight into Tone Jones, so match the schema exactly.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ---------------------------------------------------------------------------------------------
// Public files
// ---------------------------------------------------------------------------------------------

const table = (head: string[], rows: string[][]) =>
  [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map((c) => c.replace(/\|/g, "\\|")).join(" | ")} |`)].join("\n");

/** The human-readable data guide, served as open/DATA.md. */
export function dataGuide() {
  const fieldRows = INSTRUMENT_FIELDS.map((f) => [
    `\`${f.key}\``,
    f.label,
    f.required ? "yes" : f.requiredWhenNew ? "new instruments" : f.requiredIf ? `when layout is ${f.requiredIf.equals}` : "no",
    f.sound ? "yes" : "no",
    placeholderText(f.placeholder) || "",
  ]);
  const layoutRows = layoutsOf().map((l) => [l.family, l.label, l.controls.map((c) => c.name).join(", ")]);
  const partRows = PART_IDS.map((p) => {
    const fam = familyOf(p);
    return [`\`${p}\``, PARTS[p].family, `\`${fam.keys.settings}\`, \`setup.${fam.keys.best}\``, fam.plugins.join(", ")];
  });
  return `# How Tone Jones stores data

Tone Jones finds how a song's bass, rhythm guitar or lead guitar was recorded and turns it into settings for your instruments, audio interface and GarageBand. All of its data is plain JSON, and this page describes every file. It is generated from the app's source (\`shared/open-data.ts\`), so it always matches what the app saves.

- Site: ${SITE_URL}
- Code (MIT): ${REPO_URL}
- Machine-readable index: ${url(OPEN_PATHS.index)} and ${url(OPEN_PATHS.llms)}

## Files

| File | What it holds | Public copy |
| --- | --- | --- |
| \`.cache/tones/<key>.json\` | One saved tone (a CacheEntry) | ${url(OPEN_PATHS.catalog)} (all of them, newest first, without pasted context) |
| \`.cache/gear.json\` | My gear: the current gear set | ${url(OPEN_PATHS.gear)} (the default set) |
| \`.cache/uploads/\` | Cover images and pasted pictures | \`catalog/images/\` |
| \`fixtures/*.json\` | Tones bundled with the repo, loaded on first run | |
| \`.cache/drafts/\` | Scratch space for in-editor imports | |

## A saved tone (CacheEntry)

Schema: ${url(OPEN_PATHS.entrySchema)}

\`\`\`
{
  key:       "artist--song[--part]--<gear hash>",
  createdAt: ISO date,
  request:   { song, artist, part?, gear, context? },
  result:    the tone (shape depends on the part),
  image?:    { src, source, sourceUrl, width?, height? },
  library?:  [{ title, url }]   every source any lookup of this song found
}
\`\`\`

- **key**: slugs of artist and song, then the part for guitar parts, then the first 8 hex characters of a SHA-1 of the gear that part uses. Bass hashes \`{ basses, rig, altAmp }\`; guitar parts hash \`{ guitars, rig }\`. Changing a bass never touches guitar tones, and the same song with another gear set is a separate entry.
- **request.gear**: the gear as a lookup sends it, one text line per instrument (\`Make Model: pickups, strings, …\`).
- **result**: the object the model returns through \`${SUBMIT_TOOL_NAME}\`. Every setting can carry a \`source\` (or \`documented\`) index, 1-based into \`sources\`; no index means inferred.

### Parts

${table(["Part", "Family", "Instrument fields in result", "GarageBand plug-ins"], partRows)}

Result schemas: ${PART_IDS.map((p) => `[${p}](${url(OPEN_PATHS.resultSchema(p))})`).join(", ")}.

Main result fields: \`song\`, \`artist\`, \`tuning\`, \`summary\`, \`caveat\`, \`setup\` (best instrument, pickups and tone, technique), one settings entry per owned instrument with every control, the plug-in settings (\`garageband\` for bass; \`ampDesigner\` and \`pedalboard\` for guitar), \`quickDial\` (interface gain and anything not on a plug-in), \`altAmp\` (bass), and \`sources\`.

Knobs are \`{ unit: "ten" | "clock", from, to }\`: \`ten\` is a printed 0-10 scale, \`clock\` is hours 1-12 (7 = minimum, 12 = center, 5 = maximum). Selectors use a 1-based \`position\`.

## My gear (a gear set)

Schema: ${url(OPEN_PATHS.gearSchema)}

\`\`\`
{ instruments: Instrument[], rig: string, altAmp?: string }
\`\`\`

Tone Jones uses one gear set at a time. Sound fields go into the lookup and so into the cache key; looks and history fields don't.

${table(["Field", "Label", "Required", "Sent to lookups", "Example"], fieldRows)}

Every instrument also has \`id\` and \`family\` (${FAMILY_IDS.join(" or ")}).

### Control layouts

Pick one as \`layout\`, or \`${CUSTOM_LAYOUT}\` and describe the knobs and switches in \`controls\`. A new layout is one entry in \`shared/instruments.ts\`.

${table(["Family", "Layout", "Controls"], layoutRows)}

## Extending Tone Jones from any chat

The site's **AI prompt** button copies a prompt that carries the research rules (at least ${MIN_SOURCES} sources, cached articles allowed), this data model and the exact schema for the answer. Paste it into any chat with your request. The plain version is at ${url(OPEN_PATHS.prompt)}.

To use the JSON a chat returns:

- **A song tone**: from the repo root, run \`npx tsx .cursor/skills/tone-jones-import/scripts/brief.ts "<song>" "<artist>" [--part rhythm|lead]\`. Save the JSON at the \`WRITE RESULT TO\` path it prints, then run \`npx tsx .cursor/skills/tone-jones-import/scripts/save.ts <key>\`. It checks the answer against the schema and saves it. Or ask Cursor or Claude Code to "save this tone" with the JSON.
- **An instrument**: add it under **My gear**, or append it to \`instruments\` in \`.cache/gear.json\`.
- **A gear set**: copy \`.cache/gear.json\` somewhere safe, then replace it with the set's \`gear\` object. Tones saved with other sets stay saved under their own keys.
`;
}

/** llms.txt: the index an agent reads first. */
export function llmsTxt() {
  return `# Tone Jones

> Open-source guitar and bass tone finder. For a song's bass, rhythm guitar or lead guitar part it records how the tone was made, with cited sources, and turns it into settings for the user's own instruments, audio interface and GarageBand. All data is public JSON; no login.

## Docs

- [How Tone Jones stores data](${url(OPEN_PATHS.guide)}): every file and field
- [Research prompt](${url(OPEN_PATHS.prompt)}): paste into a chat with a request to add a song, instrument or gear set
- [Index](${url(OPEN_PATHS.index)}): every public file and schema

## Data

- [Saved tones](${url(OPEN_PATHS.catalog)}): array of CacheEntry
- [Default gear set](${url(OPEN_PATHS.gear)})

## Schemas

- [Saved tone](${url(OPEN_PATHS.entrySchema)})
${PART_IDS.map((p) => `- [${PARTS[p].label} result](${url(OPEN_PATHS.resultSchema(p))})`).join("\n")}
- [Gear set](${url(OPEN_PATHS.gearSchema)})

## Code

- [Repository](${REPO_URL}): MIT license
`;
}

/** Every public file, by path from the site root. */
export function openDataFiles(): Record<string, string> {
  const pretty = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;
  const files: Record<string, string> = {
    [OPEN_PATHS.llms]: llmsTxt(),
    [OPEN_PATHS.guide]: dataGuide(),
    [OPEN_PATHS.prompt]: `${agentPrompt({ kind: "any" })}\n`,
    [OPEN_PATHS.gear]: pretty({ gear: DEFAULT_SETUP, asSentToLookups: toGearProfile(DEFAULT_SETUP) }),
    [OPEN_PATHS.gearSchema]: pretty(gearSchema()),
    [OPEN_PATHS.entrySchema]: pretty(entrySchema()),
    ...Object.fromEntries(PART_IDS.map((p) => [OPEN_PATHS.resultSchema(p), pretty(resultSchema(p))])),
  };
  files[OPEN_PATHS.index] = pretty({
    name: "Tone Jones",
    description: "Open data for the Tone Jones guitar and bass tone finder. No login.",
    site: SITE_URL,
    repository: REPO_URL,
    license: "MIT",
    files: Object.keys(files).concat(OPEN_PATHS.index, OPEN_PATHS.catalog).sort().map((p) => url(p)),
  });
  return files;
}
