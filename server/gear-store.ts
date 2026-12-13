/** The user's gear, saved by My gear in .cache/gear.json. Falls back to shared/default-gear.ts. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_SETUP } from "../shared/default-gear.js";
import { instrumentErrors, instrumentName, parseGear, type Gear } from "../shared/gear.js";

const FILE = path.resolve(".cache/gear.json");

export async function loadGear(): Promise<Gear> {
  const raw = await readFile(FILE, "utf8").then(JSON.parse).catch(() => null);
  return parseGear(raw) ?? DEFAULT_SETUP;
}

/** Validate and store. Returns the stored gear, or an error message. */
export async function saveGear(input: unknown): Promise<Gear | string> {
  const gear = parseGear(input);
  if (!gear) return "Not a gear list";
  if (!gear.rig.trim()) return "Rig is required";
  for (const i of gear.instruments) {
    const errors = instrumentErrors(i, false);
    if (errors.length) return `${instrumentName(i) || "An instrument"}: ${errors.join("; ")}`;
  }
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(gear, null, 2));
  return gear;
}
