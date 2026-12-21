/**
 * The small, constant part of Tone Jones's open data: where the public files live and what the
 * AI prompt can ask for. Kept apart from shared/open-data.ts so the page can show the AI prompt
 * button without loading the schemas until the dialog opens.
 */
import type { Part } from "./parts.js";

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

export type AskKind = "song" | "instrument" | "gearSet" | "any";

export const ASK_KINDS: { value: AskKind; label: string }[] = [
  { value: "song", label: "Song" },
  { value: "instrument", label: "Instrument" },
  { value: "gearSet", label: "Gear set" },
  { value: "any", label: "Anything" },
];

