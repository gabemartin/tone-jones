import { useState } from "react";
import { CUSTOM_LAYOUT, fieldsFor, INSTRUMENT_FIELDS, instrumentName, layoutOptions, newId, RIG_FIELDS, type Gear, type Instrument } from "../../../shared/gear";
import { FAMILIES, type FamilyId } from "../../../shared/parts";
import { FieldsDialog } from "./FieldsDialog";
import { Strip } from "./Module";
import { Button } from "@/components/ui/button";

type Editing = { kind: "instrument"; value: Instrument; isNew: boolean } | { kind: "rig" } | null;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const blank = (family: FamilyId): Instrument => ({ id: newId(), family, make: "", model: "", pickups: "", layout: CUSTOM_LAYOUT });

/** My gear: instruments listed by family with Edit and Add, and the rig. Saving calls onChange. */
export function GearPanel({ gear, onChange }: { gear: Gear; onChange: (next: Gear) => void | Promise<void> }) {
  const [editing, setEditing] = useState<Editing>(null);
  const close = () => setEditing(null);
  const families = Object.keys(FAMILIES) as FamilyId[];

  async function saveInstrument(next: Instrument) {
    const exists = gear.instruments.some((i) => i.id === next.id);
    const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => typeof v !== "string" || v.trim() !== "")) as unknown as Instrument;
    await onChange({ ...gear, instruments: exists ? gear.instruments.map((i) => (i.id === next.id ? clean : i)) : [...gear.instruments, clean] });
    close();
  }

  async function removeInstrument(id: string) {
    const target = gear.instruments.find((i) => i.id === id);
    if (!target || !confirm(`Remove ${instrumentName(target)} from My gear?`)) return;
    await onChange({ ...gear, instruments: gear.instruments.filter((i) => i.id !== id) });
    close();
  }

  const current = editing?.kind === "instrument" ? editing : null;

  return (
    <div className="tj-gear-panel">
      {families.map((family) => {
        const { plural, noun } = FAMILIES[family];
        const list = gear.instruments.filter((i) => i.family === family);
        return (
          <section key={family} className="tj-gear-group" data-family={family}>
            <Strip aside={String(list.length)}>{capital(plural)}</Strip>
            <ul className="tj-gear-list">
              {list.map((i) => (
                <li key={i.id} className="tj-gear-item">
                  <span className="tj-gear-text">
                    <span className="tj-gear-name">{instrumentName(i)}</span>
                    <span className="tj-gear-detail">{[i.pickups, i.layout === CUSTOM_LAYOUT ? i.controls : `${i.layout} controls`].filter(Boolean).join(" · ")}</span>
                    {i.finish && <span className="tj-gear-detail tj-gear-finish">{i.finish}</span>}
                  </span>
                  <Button type="button" size="sm" variant="outline" aria-label={`Edit ${instrumentName(i)}`} onClick={() => setEditing({ kind: "instrument", value: i, isNew: false })}>
                    Edit
                  </Button>
                </li>
              ))}
            </ul>
            <Button type="button" size="sm" variant="outline" className="tj-gear-add" onClick={() => setEditing({ kind: "instrument", value: blank(family), isNew: true })}>
              + Add {noun}
            </Button>
          </section>
        );
      })}

      <section className="tj-gear-group">
        <Strip>Signal chain</Strip>
        <ul className="tj-gear-list">
          <li className="tj-gear-item">
            <span className="tj-gear-text">
              <span className="tj-gear-name">{gear.rig}</span>
              {gear.altAmp && <span className="tj-gear-detail">Alt amp (bass): {gear.altAmp}</span>}
            </span>
            <Button type="button" size="sm" variant="outline" aria-label="Edit signal chain" onClick={() => setEditing({ kind: "rig" })}>
              Edit
            </Button>
          </li>
        </ul>
      </section>

      <FieldsDialog<Record<string, string | undefined>>
        open={!!current}
        title={current ? (current.isNew ? `Add a ${FAMILIES[current.value.family].noun}` : `Edit ${instrumentName(current.value)}`) : ""}
        description={
          current?.isNew
            ? "The more detail, the closer the settings. Starred fields are required for a new instrument."
            : "Sound fields are sent with every lookup, so changing them starts fresh results for this gear. Finish and year are just for you."
        }
        fields={fieldsFor(INSTRUMENT_FIELDS, current?.value.family ?? "bass")}
        initial={(current?.value ?? blank("bass")) as unknown as Record<string, string | undefined>}
        isNew={!!current?.isNew}
        options={{ layout: current ? layoutOptions(current.value.family) : [] }}
        hidden={(v) => (v.layout === CUSTOM_LAYOUT ? [] : ["controls"])}
        onSave={(v) => saveInstrument({ ...(v as unknown as Instrument), id: current!.value.id, family: current!.value.family })}
        onClose={close}
        extra={
          current && !current.isNew ? (
            <Button type="button" variant="destructive" onClick={() => removeInstrument(current.value.id)}>
              Remove
            </Button>
          ) : undefined
        }
      />

      <FieldsDialog<{ rig: string; altAmp?: string }>
        open={editing?.kind === "rig"}
        title="Edit signal chain"
        description="Sent with every lookup."
        fields={RIG_FIELDS}
        initial={{ rig: gear.rig, altAmp: gear.altAmp }}
        isNew={false}
        onSave={async (v) => {
          await onChange({ ...gear, rig: v.rig.trim(), altAmp: v.altAmp?.trim() || undefined });
          close();
        }}
        onClose={close}
      />
    </div>
  );
}
