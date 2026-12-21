import type { ReactNode } from "react";
import type { ToneResult } from "../../../shared/types";
import type { PluginId } from "../../../shared/parts";
import { gbRows, splitTone, startingPatch } from "../../../shared/garageband";
import { adStartingPatch, ampDesignerRows, pedalRows, PEDALS, type PedalName, type Row } from "../../../shared/garageband-guitar";
import { namRig, SLOT_LABELS, type Capture } from "../../../shared/captures";
import { GarageBandAmpPanel } from "./GarageBandAmp";
import { KnobRow, SourceTag, useTableView } from "./KnobRow";
import { SettingsList } from "./SettingsList";
import type { KnobStyle } from "./KnobDial";
import { Module, Strip } from "./Module";
import { FitWidth } from "./FitWidth";
import { SegmentedTabs } from "./SegmentedTabs";
import type { AmpView } from "@/prefs";

/**
 * One tone-sheet module per GarageBand plug-in. The sheet renders a family's plug-ins from
 * FAMILIES[..].plugins, so a new plug-in = one entry in RIG_MODULES. Swap any entry for a richer
 * view (e.g. an Amp Designer faceplate) without touching the data code.
 */
export interface RigModuleProps {
  tone: ToneResult;
  /** "01", "02"…: the module's step number in the signal chain. */
  num: string;
  showWhy: boolean;
  knobStyle: KnobStyle;
  /** Faceplate or plain list, for plug-ins drawn as a faceplate. Remembered in prefs. */
  ampView: AmpView;
  onAmpView: (view: AmpView) => void;
  /** Which amp the sheet dials in: GarageBand's plug-ins, or NAM captures of the real gear. */
  rig: RigChoice;
}

export type RigChoice = "garageband" | "nam";
export const RIG_CHOICES = [
  { value: "garageband" as const, label: "GarageBand" },
  { value: "nam" as const, label: "NAM" },
];

/** NAM captures cover drive, amp and cab; the Pedalboard keeps everything after them (delay, modulation...). */
const NAM_COVERS: readonly PedalName[] = PEDALS.Distortion;

const AMP_VIEWS = [
  { value: "graphic" as const, label: "Graphic" },
  { value: "list" as const, label: "List" },
];

const title = (num: string, text: string) => (
  <>
    <span className="tj-module-num">{num}</span>
    {text}
  </>
);

/** "Load this Library patch, then change these menus": the first steps on any amp plug-in. */
function PatchSteps({ start, plugin, last }: { start: { patch: { name: string; category: string }; change: { menu: string; to: string }[] }; plugin: string; last: ReactNode }) {
  return (
    <ol className="tj-gb-steps">
      <li>
        In the Library, open <b>{start.patch.category}</b> and pick <b>{start.patch.name}</b>.
      </li>
      {start.change.map((c) => (
        <li key={c.menu}>
          In {plugin}, set the <b>{c.menu}</b> menu to <b>{c.to}</b>.
        </li>
      ))}
      <li>{last}</li>
    </ol>
  );
}

function BassAmpDesignerModule({ tone, num, showWhy, knobStyle, ampView, onAmpView }: RigModuleProps) {
  const { gb, other } = splitTone(tone);
  const start = startingPatch(gb);
  // Table view replaces both drawings, so the Graphic/List switch only shows with knobs.
  const table = useTableView();
  return (
    <Module
      tone="olive"
      icon="amp"
      title={title(num, "GarageBand · Bass Amp Designer")}
      aside={start ? "Hover a control for why. Dimmed: leave as loaded" : "Hover a control for why. Dimmed: leave at the preset"}
    >
      {gb.derived && (
        <p className="tj-note tj-note-top">
          This tone was saved before GarageBand-specific settings existed, so it's mapped from the generic settings. Use Refresh for settings written for the Bass Amp Designer.
        </p>
      )}
      {start && <PatchSteps start={start} plugin="Bass Amp Designer" last="Set the lit controls below." />}
      {!table && <SegmentedTabs label="Show Bass Amp Designer as" className="tj-amp-view" value={ampView} onChange={onAmpView} options={AMP_VIEWS} />}
      {table || ampView === "list" ? (
        <SettingsList rows={gbRows(gb)} knobStyle={knobStyle} showWhy={showWhy} />
      ) : (
        <FitWidth natural={1000}>
          <GarageBandAmpPanel gb={gb} showWhy={showWhy} />
        </FitWidth>
      )}
      {other.length > 0 && (
        <div className="tj-divider">
          <Strip>Also in GarageBand</Strip>
          <KnobRow rows={other} knobStyle={knobStyle} showWhy={showWhy} />
        </div>
      )}
    </Module>
  );
}

function AmpDesignerModule({ tone, num, showWhy, knobStyle }: RigModuleProps) {
  const rows = tone.ampDesigner ? ampDesignerRows(tone.ampDesigner) : [];
  const start = tone.ampDesigner && adStartingPatch(tone.ampDesigner);
  return (
    <Module tone="olive" icon="amp" title={title(num, "GarageBand · Amp Designer")} aside={start ? "Controls not listed: leave as loaded" : "Controls not listed: leave at the preset"}>
      {start && <PatchSteps start={start} plugin="Amp Designer" last="Set the controls below. On the Pedalboard, keep only the pedals listed in the next step and switch off the rest." />}
      {rows.length ? <KnobRow rows={rows} knobStyle={knobStyle} showWhy={showWhy} /> : <p className="tj-note">No Amp Designer settings returned. Use Refresh.</p>}
    </Module>
  );
}

function PedalboardModule({ tone, num, showWhy, knobStyle, rig }: RigModuleProps) {
  const pedals = (tone.pedalboard ?? []).filter((p) => rig !== "nam" || !NAM_COVERS.includes(p.pedal));
  return (
    <Module tone="olive" icon="plug" title={title(num, "GarageBand · Pedalboard")} aside={pedals.length ? "In signal order, guitar first" : undefined}>
      {pedals.length === 0 ? (
        <p className="tj-note">No pedals: the amp covers this part.</p>
      ) : (
        pedals.map((p, i) => (
          <div key={`${p.pedal}-${i}`} className={i ? "tj-divider" : undefined}>
            <Strip aside={p.source ? <SourceTag n={p.source} /> : undefined}>{p.pedal}</Strip>
            {showWhy && p.why && <p className="tj-note">{p.why}</p>}
            <KnobRow rows={pedalRows(p)} knobStyle={knobStyle} showWhy={showWhy} />
          </div>
        ))
      )}
    </Module>
  );
}

/** A capture as a settings row whose value opens its TONE3000 page, so it reads (and switches to Table view) like every other setting. */
const captureRow = (c: Capture, alternate = false): Row => ({
  parameter: alternate ? `Or: ${SLOT_LABELS[c.slot].toLowerCase()}` : SLOT_LABELS[c.slot],
  value: c.title,
  href: c.url,
  detail: `by ${c.creator} · ${c.load}`,
  why: c.why,
});

/** Neural Amp Modeler: one capture per piece of the original rig, in signal order. */
function NamModule({ tone, num, showWhy, knobStyle }: RigModuleProps) {
  return (
    <Module tone="olive" icon="amp" title={title(num, "NAM plug-in")} aside="Real gear, captured">
      <p className="tj-note tj-note-top">
        Add one NAM plug-in (Audio Units › Steven Atkinson) per capture, in this order, and bypass Amp Designer. Tap a capture to download it from TONE3000.
      </p>
      {namRig(tone).map((s, i) => (
        <div key={`${s.gear}-${i}`} className="tj-divider">
          <Strip aside={<SourceTag n={s.source} />}>{s.gear}</Strip>
          {showWhy && s.why && <p className="tj-note">{s.why}</p>}
          {s.pick ? (
            <KnobRow rows={[captureRow(s.pick), ...s.alternates.map((c) => captureRow(c, true))]} knobStyle={knobStyle} showWhy={showWhy} />
          ) : (
            <p className="tj-note">No capture picked for this gear yet.</p>
          )}
        </div>
      ))}
    </Module>
  );
}

export const RIG_MODULES: Record<PluginId | "nam", (props: RigModuleProps) => ReactNode> = {
  nam: NamModule,
  bassAmpDesigner: BassAmpDesignerModule,
  ampDesigner: AmpDesignerModule,
  pedalboard: PedalboardModule,
};
