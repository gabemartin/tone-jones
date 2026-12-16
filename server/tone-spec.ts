/**
 * What a tone answer must contain and how it is asked for. Shared by the API route and the
 * in-editor import scripts (.cursor/skills/tone-jones-import) so both produce the same entries.
 * The schema and prompt are built per part from shared/parts.ts; only plug-in schemas and a few
 * family phrases live here.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { GB_AMPS, GB_CABINETS, GB_EQ_BANDS, GB_MICS, type Source, type ToneRequest, type ToneResult } from "../shared/types.js";
import { describeControls } from "../shared/instruments.js";
import { familyOf, instrumentsFor, PARTS, partOf, type FamilyId, type Part, type PluginId } from "../shared/parts.js";
import { AD_AMPS, AD_CABINETS, AD_CONTROLS, AD_EQ_TYPES, AD_FX_MODES, AD_MICS, AD_REVERBS, PEDAL_NAMES, PEDALS } from "../shared/garageband-guitar.js";

export const MAX_SEARCHES = 6;

const KNOB_SCHEMA = {
  type: "object",
  description:
    "Use for every rotary control instead of writing the position in text. unit 'clock' = hours 1-12 (7 o'clock is minimum, 12 is center, 5 is maximum); unit 'ten' = printed 0-10 scale. Use the unit the source or knob uses. from === to for a single point. Put any extra info (frequency, switches) in detail.",
  required: ["unit", "from", "to"],
  properties: { unit: { type: "string", enum: ["ten", "clock"] }, from: { type: "number" }, to: { type: "number" } },
} as const;

const SOURCE = {
  type: "integer",
  minimum: 1,
  description: "ONLY if a cited source states this specific setting or fact: its 1-based index in `sources`. Omit when the setting is inferred.",
} as const;

const GB_KNOB = { ...KNOB_SCHEMA, description: "GarageBand knobs read 0-10: use unit 'ten'. from === to for a single point." } as const;
const why = { type: "string", description: "One short sentence." } as const;

export const GB_CONTROLS = ["amp", "cabinet", "mic", "channel", "bright", "gain", "eq", "bass", "mid", "treble", "low", "midFreq", "high", "graphicEq", "compressor", "comp", "compGain", "compMode", "master", "blend", "diBoost", "diHfCut", "diTone"] as const;

const GARAGEBAND_SCHEMA = {
  type: "object",
  description:
    "Settings for GarageBand's Bass Amp Designer plug-in, control by control as they appear on its faceplate. Set every control you have an opinion on; omit ones to leave at the preset.",
  required: ["amp", "cabinet", "mic", "eq", "compressor", "why"],
  properties: {
    amp: { type: "string", enum: GB_AMPS, description: "Classic Amp = 1969 300 W tube head (SVT-style); Flip Top Amp = 1960 tube combo (B-15-style); Modern Amp = 1989 360 W 12-tube head." },
    cabinet: { type: "string", enum: GB_CABINETS },
    mic: { type: "string", enum: GB_MICS, description: "Condenser 87 = transparent, balanced; Dynamic 20 = brighter, lower mids rolled off; Dynamic 421 = wide range, slight treble lift." },
    channel: { type: "string", enum: ["I", "II"], description: "I = active basses (0 dB); II = passive basses (-15 dB)." },
    bright: { type: "boolean", description: "Bright switch: adds highs and upper mids." },
    gain: GB_KNOB,
    eq: {
      type: "object",
      required: ["on"],
      properties: {
        on: { type: "boolean" },
        bass: GB_KNOB,
        mid: GB_KNOB,
        treble: GB_KNOB,
        low: { type: "boolean", description: "Low switch (alters the Bass knob's voicing; Apple doesn't document how). Omit unless a source says how it sounds." },
        midFreq: { type: "integer", enum: [1, 2, 3], description: "1·2·3 switch selecting the Mid knob's frequency, low to high. Omit if unsure." },
        high: { type: "boolean", description: "High switch (alters the Treble knob's voicing; Apple doesn't document how). Omit unless a source says how it sounds." },
      },
    },
    graphicEq: {
      type: "object",
      description: `7-band graphic EQ on the grille. bands = dB boost/cut for ${GB_EQ_BANDS.join(", ")} Hz, 0 = flat, keep within ±12.`,
      required: ["on"],
      properties: {
        on: { type: "boolean" },
        position: { type: "string", enum: ["pre", "post"], description: "Before or after the compressor." },
        bands: { type: "array", items: { type: "number" }, minItems: 7, maxItems: 7 },
      },
    },
    compressor: {
      type: "object",
      required: ["on"],
      properties: {
        on: { type: "boolean" },
        comp: GB_KNOB,
        gain: GB_KNOB,
        mode: { type: "string", enum: ["soft", "hard"], description: "hard = firmer level control; soft = slow attack, longer sustain." },
      },
    },
    master: GB_KNOB,
    directBox: { type: "number", description: "Amp ↔ Direct Box blend slider: 0 = all amp, 100 = all direct box." },
    di: {
      type: "object",
      description: "The Direct Box page. Set it whenever directBox > 0.",
      properties: {
        boost: { ...GB_KNOB, description: "Boost knob (D.I. input gain), read 0-10." },
        hfCut: { type: "boolean", description: "HF Cut button: high-frequency cut to reduce noise." },
        toneOn: { type: "boolean", description: "Tone ON button: enables the Tone shape knob." },
        tone: {
          type: "integer",
          enum: [1, 2, 3, 4, 5, 6],
          description:
            "Tone shape: 1 = -6 dB scoop around 800 Hz; 2 = deep -24 dB notch at 800 Hz; 3 = -3 dB scoop around 800-1200 Hz; 4 = -3 dB dip around 8 kHz, slight lows lift, +3 dB above 10 kHz; 5 = low cut ramping up to +3 dB at ~900 Hz; 6 = like 5 plus a ~6 dB top roll-off.",
        },
      },
    },
    documented: {
      type: "object",
      description: "ONLY for controls whose setting a cited source states (rare: the original sessions predate GarageBand, so a source must describe the matching gear or setting): control -> 1-based index in `sources`. Omit everything inferred.",
      properties: Object.fromEntries(GB_CONTROLS.map((k) => [k, { type: "integer", minimum: 1 }])),
    },
    why: {
      type: "object",
      description: "One short sentence per control you set, keyed by control.",
      properties: Object.fromEntries(GB_CONTROLS.map((k) => [k, why])),
    },
  },
} as const;

const AMP_DESIGNER_SCHEMA = {
  type: "object",
  description:
    "Settings for GarageBand's Amp Designer plug-in (guitar amp), control by control as on its faceplate. Set every control you have an opinion on; omit ones to leave at the preset.",
  required: ["amp", "cabinet", "mic", "why"],
  properties: {
    amp: { type: "string", enum: AD_AMPS, description: "The amp model closest to the one on the record." },
    cabinet: { type: "string", enum: AD_CABINETS },
    eqType: { type: "string", enum: AD_EQ_TYPES, description: "Tone stack voicing." },
    mic: { type: "string", enum: AD_MICS },
    micPosition: { type: "string", description: "Mic placement in a few words, e.g. 'centered, close' or 'off-axis, back a little'." },
    gain: GB_KNOB,
    bass: GB_KNOB,
    mids: GB_KNOB,
    treble: GB_KNOB,
    presence: GB_KNOB,
    master: GB_KNOB,
    output: GB_KNOB,
    reverb: {
      type: "object",
      required: ["on"],
      properties: { on: { type: "boolean" }, type: { type: "string", enum: AD_REVERBS }, level: GB_KNOB },
    },
    fx: {
      type: "object",
      description: "The amp's built-in tremolo/vibrato.",
      required: ["on"],
      properties: { on: { type: "boolean" }, mode: { type: "string", enum: AD_FX_MODES }, depth: GB_KNOB, speed: GB_KNOB },
    },
    documented: {
      type: "object",
      description: "ONLY for controls whose setting a cited source states: control -> 1-based index in `sources`. Omit everything inferred.",
      properties: Object.fromEntries(AD_CONTROLS.map((k) => [k, { type: "integer", minimum: 1 }])),
    },
    why: {
      type: "object",
      description: "One short sentence per control you set, keyed by control.",
      properties: Object.fromEntries(AD_CONTROLS.map((k) => [k, why])),
    },
  },
} as const;

const PEDALBOARD_SCHEMA = {
  type: "array",
  description: `GarageBand Pedalboard stompboxes in signal order (guitar first). Only these pedals exist: ${Object.entries(PEDALS)
    .map(([group, names]) => `${group}: ${names.join(", ")}`)
    .join("; ")}. Empty array when the part has no effects beyond the amp.`,
  items: {
    type: "object",
    required: ["pedal", "controls", "why"],
    properties: {
      pedal: { type: "string", enum: PEDAL_NAMES },
      controls: {
        type: "array",
        description: "Each knob or switch you set, named as printed on the pedal.",
        items: {
          type: "object",
          required: ["control"],
          properties: {
            control: { type: "string" },
            knob: GB_KNOB,
            value: { type: "string", description: "Switch positions or anything that is not a knob. Max ~6 words." },
            source: SOURCE,
          },
        },
      },
      why: { type: "string", description: "One short sentence: which effect on the record this stands in for." },
      source: { ...SOURCE, description: "ONLY if a cited source says this effect (or the original pedal) is on the record: its 1-based index in `sources`." },
    },
  },
} as const;

/** How each GarageBand plug-in appears in the schema and prompt. */
const PLUGIN_SPECS: Record<PluginId, { key: string; type: "object" | "array"; schema: object; prompt: string }> = {
  bassAmpDesigner: {
    key: "garageband",
    type: "object",
    schema: GARAGEBAND_SCHEMA,
    prompt:
      'Put all GarageBand amp settings in "garageband", mapped to the Bass Amp Designer\'s actual controls (amp, cabinet, mic, channel, bright, gain, EQ, graphic EQ, compressor, master, amp/direct-box blend, and the Direct Box page when any DI is blended in).',
  },
  ampDesigner: {
    key: "ampDesigner",
    type: "object",
    schema: AMP_DESIGNER_SCHEMA,
    prompt:
      'Put all GarageBand amp settings in "ampDesigner", mapped to Amp Designer\'s actual controls (amp, cabinet, EQ type, mic and its position, gain, bass, mids, treble, presence, master, output, reverb, tremolo/vibrato).',
  },
  pedalboard: {
    key: "pedalboard",
    type: "array",
    schema: PEDALBOARD_SCHEMA,
    prompt:
      'Put every effect on the record that the amp doesn\'t cover (drive, fuzz, wah, chorus, delay, ...) in "pedalboard", in signal order, using only the Pedalboard stompboxes listed in the schema; leave it empty when the part is dry.',
  },
};

/** Prompt phrases that differ by family. */
const FAMILY_SPECS: Record<FamilyId, { research: string; quickDialAvoid: string; pluginNames: string }> = {
  bass: { research: "bass, strings, pickups, technique, studio signal chain", quickDialAvoid: "amp, EQ or compressor", pluginNames: "the Bass Amp Designer" },
  guitar: { research: "guitar, pickups, amp, effects, technique, studio signal chain", quickDialAvoid: "amp, EQ, reverb or pedal", pluginNames: "Amp Designer or the Pedalboard" },
};

const pluginsOf = (part: Part) => familyOf(part).plugins.map((id) => PLUGIN_SPECS[id]);

export const SUBMIT_TOOL_NAME = "submit_tone_settings";

/** The submit tool for one part. Bass builds the same schema the app has always used. */
export function submitTool(part: Part): Anthropic.Tool {
  const family = familyOf(part);
  const { noun, plural, keys } = family;
  const fam = FAMILY_SPECS[PARTS[part].family];
  const plugins = pluginsOf(part);
  return {
    name: SUBMIT_TOOL_NAME,
    description: `Submit the final ${PARTS[part].toneNoun} tone settings for the requested song.`,
    input_schema: {
      type: "object",
      required: ["song", "artist", "tuning", "summary", "setup", keys.settings, ...plugins.map((p) => p.key), "quickDial", "sources"],
      properties: {
        song: { type: "string" },
        artist: { type: "string" },
        tuning: {
          type: "string",
          description: `Tuning of the ${noun} on the recording, with note names, e.g. ${family.tuning.examples}. Default to '${family.tuning.standard}' unless another tuning is well known for this song.`,
        },
        tuningSource: { ...SOURCE, description: "ONLY if a cited source (tab, transcription, interview) states this song's tuning: its 1-based index in `sources`. Omit when guessed." },
        summary: { type: "string", description: "1-2 sentences describing the recorded tone. No disclaimers here." },
        caveat: { type: "string", description: "One short sentence if settings are inferred rather than documented." },
        setup: {
          type: "object",
          description: "Every field is required and must be a non-empty sentence.",
          required: [keys.best, "pickupsAndTone", keys.technique],
          properties: {
            [keys.best]: { type: "string", minLength: 1, description: `Which ONE of the user's owned ${plural} to play, by number and name, plus a short reason.` },
            pickupsAndTone: { type: "string", minLength: 1 },
            [keys.technique]: { type: "string", minLength: 1 },
            [keys.bestSource]: { ...SOURCE, description: `ONLY if a cited source says the artist used this kind of ${noun} on this song or era: its 1-based index in \`sources\`.` },
          },
        },
        quickDial: {
          type: "array",
          description: `Only settings that are NOT on ${fam.pluginNames}: the audio interface input gain (section 'Interface'), and extras like panning (section 'Mix'). Never repeat ${fam.quickDialAvoid} settings here.`,
          items: {
            type: "object",
            required: ["section", "parameter", "why"],
            properties: {
              section: { type: "string" },
              parameter: { type: "string" },
              value: { type: "string", description: "Non-rotary settings only (model/cab, ratio, blend). Max ~8 words. OMIT when knob is set." },
              detail: { type: "string", description: "Optional qualifier, max ~8 words." },
              why: { type: "string", description: "One short sentence." },
              knob: KNOB_SCHEMA,
              source: SOURCE,
            },
          },
        },
        [keys.settings]: {
          type: "array",
          description: `One entry for EVERY ${noun} the user owns, best match first (the one in setup.${keys.best}), so whichever ${noun} they pick up they can dial it in.`,
          items: {
            type: "object",
            required: [keys.item, "fit", "controls"],
            properties: {
              [keys.item]: { type: "string", description: `The ${noun}'s name exactly as in the user's list, without the number.` },
              fit: { type: "string", description: `One short sentence: how close this ${noun} gets to the recorded tone.` },
              controls: {
                type: "array",
                description: `Every control on this ${noun}, using the exact control names listed for it.`,
                items: {
                  type: "object",
                  required: ["control", "why"],
                  properties: {
                    control: { type: "string", description: `Exact control name from the ${noun}'s list.` },
                    knob: { ...KNOB_SCHEMA, description: "For knobs: unit 'ten'. from === to for a single point." },
                    position: { type: "integer", minimum: 1, description: "For selectors: 1-based position." },
                    value: { type: "string", description: "Only for something that is neither a knob nor a selector position. Max ~6 words." },
                    why: { type: "string", description: "One short sentence." },
                    source: SOURCE,
                  },
                },
              },
            },
          },
        },
        ...Object.fromEntries(plugins.map((p) => [p.key, p.schema])),
        ...(family.altAmp
          ? {
              altAmp: {
                type: "object",
                description: "Settings for the user's alternate amp, if given.",
                required: ["name", "rows"],
                properties: {
                  name: { type: "string" },
                  caveat: { type: "string" },
                  rows: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["parameter", "value"],
                      properties: { parameter: { type: "string" }, value: { type: "string" }, knob: KNOB_SCHEMA, source: SOURCE },
                    },
                  },
                },
              },
            }
          : {}),
        sources: {
          type: "array",
          items: {
            type: "object",
            required: ["title", "url"],
            properties: { title: { type: "string" }, url: { type: "string" } },
          },
        },
      },
    },
  };
}

export function prompt(req: ToneRequest) {
  const { song, artist, gear, context } = req;
  const part = partOf(req);
  const family = familyOf(part);
  const { noun, plural, keys } = family;
  const owned = instrumentsFor(gear, part);
  const { focus, toneNoun } = PARTS[part];
  const pasted = context?.trim() ? " or read in the pasted context" : "";
  return `Find how the ${toneNoun} tone on "${song}" by ${artist} was achieved (${FAMILY_SPECS[PARTS[part].family].research}) by searching the web, then translate it into quick-dial settings for this rig.
${focus ? `${focus}\n` : ""}
The user owns these ${plural}:
${owned.map((b, i) => `${i + 1}. ${b}\n   ${describeControls(b, PARTS[part].family)}`).join("\n")}
Rig: ${gear.rig}
${family.altAmp && gear.altAmp ? `Alternate amp to also give a conversion note for: ${gear.altAmp}` : ""}

Tuning: don't spend any searches on it; put them all into the tone. Set "tuning" to "${family.tuning.standard}" unless it is well known that this song or artist uses another tuning, or a source you found for the tone says so. Set "tuningSource" only if a cited source states the tuning; otherwise omit it. Fill every setup field (${keys.best}, pickupsAndTone, ${keys.technique}) with a concrete sentence; never leave one empty. ${keys.best} must name ONE of the user's ${plural} above (by number and name) as the closest match to the recorded sound, with a short reason, and say how to set its pickups/tone; do not recommend a ${noun} they don't own. pickupsAndTone should apply to that ${noun}. Keep each quickDial "value" to the dial position only; put extras in "detail".
In "${keys.settings}", include EVERY ${noun} the user owns, best match first, and give a setting for every control on each (each knob, and the pickup selector position if it has one) that gets that ${noun} as close as it can to the record; don't leave any to "if it has". ${pluginsOf(part).map((p) => p.prompt).join(" ")} Mark a setting as documented (its "source" / "documented" index) ONLY when a cited source states that specific fact; everything else is inferred, and inferred is fine. Never mark something documented to make it look stronger. Use knob positions (clock face or 1-10) and ranges, not vague words. Keep each quickDial value terse so it can be scanned and dialed in at a glance. Fill in every setup field. Only cite sources you actually found${pasted}. Finish by calling ${SUBMIT_TOOL_NAME}.`;
}

/**
 * On Refresh, the previous answer is the starting point: change only what new evidence contradicts.
 * `added`: the user's instruments the previous answer didn't have (gear added or edited since), which
 * get judged fresh, best-match pick included.
 */
export function anchor(prev: ToneResult, part: Part = partOf(prev), library: Source[] = [], added: string[] = []) {
  const { noun, plural } = familyOf(part);
  const { sources, part: _part, ...rest } = prev;
  const known = library.filter((l) => !sources.some((s) => s.url === l.url));
  const libraryText = known.length
    ? `

Other sources earlier lookups found for this song (saved, not cited yet). Use them if they state a setting; cite them by adding them to "sources":
${known.map((s) => `- ${s.title}: ${s.url}`).join("\n")}`
    : "";
  const gearChange = added.length
    ? `

The user's ${plural} have changed since that answer. New or changed since then:
${added.map((a) => `- ${a}`).join("\n")}
Give each of them a setting for every control. Then judge the best ${noun} again across ALL the ${plural} listed above: if one of these is a closer match to the record than the previous best, make it the best ${noun} (list it first) and say why; otherwise keep the previous best.`
    : "";
  return `

A previous answer for this ${added.length ? "song" : "exact song and gear"} is below. Treat it as the baseline, not a draft to rewrite:
- Keep the same best ${noun} and every setting unless a source you find states something that contradicts it${added.length ? `, or a newly added ${noun} is the closer match` : ""}. Different-but-equally-plausible is NOT a reason to change.
- If you do change a setting, it must be because of a cited source; set that setting's "source" to it.
- The control lists in this prompt are authoritative. Where the previous answer used controls a ${noun} doesn't have, map them onto the real controls and drop the rest.
- Keep the previous answer's sources unless they are wrong.
- Keep the previous tuning; don't search for it. Change it only if a source you find for the tone states a different one.
- The sources below are already saved and stay saved. Don't spend searches finding them again: search for NEW sources (interviews, session notes, gear rundowns, transcriptions) that aren't listed, and add what you find.

Previous answer:
${JSON.stringify({ ...rest, sources })}${gearChange}${libraryText}`;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** The minimum the UI needs; the API retries once when this fails. */
export function complete(r: ToneResult, part: Part = "bass") {
  const { keys } = familyOf(part);
  const raw = r as unknown as Record<string, unknown>;
  const settings = raw[keys.settings];
  return (
    typeof r.tuning === "string" &&
    !!r.tuning.trim() &&
    isObject(r.setup) &&
    [keys.best, "pickupsAndTone", keys.technique].every((k) => { const v = (r.setup as unknown as Record<string, unknown>)[k]; return typeof v === "string" && !!v.trim(); }) &&
    Array.isArray(r.quickDial) &&
    Array.isArray(settings) &&
    settings.length > 0 &&
    settings.every((b) => Array.isArray(b?.controls) && b.controls.length > 0) &&
    pluginsOf(part).every((p) => (p.type === "array" ? Array.isArray(raw[p.key]) : isObject(raw[p.key]))) &&
    Array.isArray(r.sources)
  );
}

/** Retry message when the model's submit input fails complete(). */
export function malformedHint(part: Part) {
  const { keys } = familyOf(part);
  const plugins = pluginsOf(part).map((p) => `\`${p.key}\` must be ${p.type === "array" ? "an array" : "an object"}`).join("; ");
  return `Your ${SUBMIT_TOOL_NAME} input was malformed: \`tuning\` must be a non-empty string; \`setup\` must be an object with string fields ${keys.best}, pickupsAndTone, ${keys.technique}; \`${keys.settings}\` must be an array of objects, each with a \`controls\` array; ${plugins}; \`quickDial\` and \`sources\` must be arrays of objects. Call ${SUBMIT_TOOL_NAME} again with valid JSON.`;
}
