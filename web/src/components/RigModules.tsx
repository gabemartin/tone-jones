import type { ReactNode } from "react";
import type { ToneResult } from "../../../shared/types";
import type { PluginId } from "../../../shared/parts";
import { gbRows, splitTone, startingPatch } from "../../../shared/garageband";
import { adStartingPatch, ampDesignerRows, pedalRows, PEDALS, type PedalName } from "../../../shared/garageband-guitar";
import { NAM_DOWNLOAD, namFiles, namPlan, type NamStep } from "../../../shared/captures";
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

const ExtLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className="tj-link" href={href} target="_blank" rel="noreferrer">{children}</a>
);

/** One NAM plug-in as settings rows, so it reads (and switches to Table view) like every other setting. */
const namRows = (s: NamStep) => [
  { parameter: "Model", value: s.model.model, detail: `${s.model.title}, by ${s.model.creator}`, why: s.model.why },
  {
    parameter: "IR",
    value: s.ir ? s.ir.model : s.model.slot === "pedal" ? "Off" : "None",
    detail: s.ir ? `${s.ir.title}, by ${s.ir.creator}` : undefined,
    why: s.ir?.why,
  },
];

/** Neural Amp Modeler: what to download once, then one NAM plug-in per capture, in signal order. */
function NamModule({ tone, num, showWhy, knobStyle }: RigModuleProps) {
  const { steps, gaps } = namPlan(tone);
  const keepsPedals = (tone.pedalboard ?? []).some((p) => !NAM_COVERS.includes(p.pedal));
  return (
    <Module tone="olive" icon="amp" title={title(num, "NAM plug-in")} aside="Replaces Amp Designer">
      <Strip>Once: get the plug-in and files</Strip>
      <ol className="tj-gb-steps">
        <li><ExtLink href={NAM_DOWNLOAD}>Install the free NAM plug-in</ExtLink>, then restart GarageBand.</li>
        <li>Download these from TONE3000 (free account):</li>
        {namFiles(steps).map((c) => (
          <li key={c.url}><ExtLink href={c.url}>{c.title}</ExtLink></li>
        ))}
      </ol>
      <div className="tj-divider">
        <Strip>On your guitar track</Strip>
        <ol className="tj-gb-steps">
          <li>In Smart Controls › Plug-ins, turn off <b>Amp Designer</b>.</li>
          <li>Add each NAM below to the next empty slot (Audio Units › Steven Atkinson › NAM).</li>
          {keepsPedals && <li>Keep the Pedalboard after them, with only the pedals in the next step.</li>}
        </ol>
      </div>
      {steps.map((s, i) => (
        <div key={s.model.url} className="tj-divider">
          <Strip aside={<SourceTag n={s.sources[0]} />}>{`NAM ${i + 1}: ${s.gear.join(" + ")}`}</Strip>
          {showWhy && s.why.map((w) => <p key={w} className="tj-note">{w}</p>)}
          <KnobRow rows={namRows(s)} knobStyle={knobStyle} showWhy={showWhy} />
          {s.model.tip && <p className="tj-note">{s.model.tip}</p>}
          {s.alternates.length > 0 && (
            <p className="tj-note">
              Other captures to try:{" "}
              {s.alternates.map((c, j) => (
                <span key={c.url}>{j ? ", " : ""}<ExtLink href={c.url}>{c.title}</ExtLink></span>
              ))}
            </p>
          )}
        </div>
      ))}
      {gaps.map((g) => (
        <p key={g.gear} className="tj-note">No capture picked yet for the {g.gear}.</p>
      ))}
      <p className="tj-note tj-divider">Too fuzzy or too loud? Turn down Input on NAM 1. Match the volume with Output on the last NAM.</p>
    </Module>
  );
}

export const RIG_MODULES: Record<PluginId | "nam", (props: RigModuleProps) => ReactNode> = {
  nam: NamModule,
  bassAmpDesigner: BassAmpDesignerModule,
  ampDesigner: AmpDesignerModule,
  pedalboard: PedalboardModule,
};
