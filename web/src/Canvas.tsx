import { useState } from "react";
import type { CacheEntry, ToneResult } from "../../shared/types";
import { ToneCard } from "@/components/ToneCard";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Prefs, SetPrefs } from "./prefs";
import { partOf, PARTS } from "../../shared/parts";

// Every fixtures/*.json shows up here, hot-reloaded on save. No API calls.
const modules = import.meta.glob<{ request: CacheEntry["request"]; result: ToneResult }>("../../fixtures/*.json", {
  eager: true,
  import: "default",
});
const fixtures = Object.entries(modules).map(([path, f]) => ({
  id: path.split("/").pop()!.replace(".json", ""),
  label: `${f.result.song} — ${f.result.artist}${partOf(f.request) === "bass" ? "" : ` (${PARTS[partOf(f.request)].label})`}`,
  result: { ...f.result, part: partOf(f.request) },
}));

export function Canvas({ prefs, setPrefs }: { prefs: Prefs; setPrefs: SetPrefs }) {
  const [id, setId] = useState(fixtures[0]?.id);
  const current = fixtures.find((f) => f.id === id);

  return (
    <>
      {fixtures.length > 1 && (
        <Tabs value={id} onValueChange={(value) => setId(String(value))} className="tj-tabs-root tj-canvas-tabs">
          <TabsList className="tj-tabs" aria-label="Fixtures">
            {fixtures.map((f) => (
              <TabsTrigger key={f.id} value={f.id} className="tj-tab">{f.label}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      {current ? <ToneCard tone={current.result} showWhy={prefs.showWhy} knobStyle={prefs.knobStyle} ampView={prefs.ampView} onAmpView={(ampView) => setPrefs({ ampView })} tableView={prefs.tableView} /> : <p className="tj-note">No fixtures found.</p>}
    </>
  );
}
