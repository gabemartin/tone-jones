import { useState, type ReactNode } from "react";
import type { Source, ToneResult } from "../../../shared/types";
import { layoutForControls } from "../../../shared/instruments";
import { instrumentView, partOf, PARTS, type InstrumentView } from "../../../shared/parts";
import { splitRows } from "../../../shared/garageband";
import { ControlPlate, plateTitle, tabTitle } from "./ControlPlate";
import { InstrumentCard } from "./instrument/InstrumentArt";
import { specForLayout } from "../../../shared/my-instruments";
import { RIG_CHOICES, RIG_MODULES, type RigChoice } from "./RigModules";
import { SegmentedTabs } from "./SegmentedTabs";
import { KnobRow, SourceTag, TableViewContext } from "./KnobRow";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { type KnobStyle } from "./KnobDial";
import { Band, Meter, Module, Strip } from "./Module";
import { PixelIcon } from "./PixelIcon";
import { provenance, toneNumber, tuningParts } from "@/setup-preview";
import type { AmpView } from "@/prefs";

export type { KnobStyle };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Every tone shows its tuning; a green check when a source states it. Each string shows the tuner's name for it when that differs. */
function Tuning({ tone }: { tone: ToneResult }) {
  const tuning = tuningParts(tone);
  if (!tuning) return null;
  return (
    <div className="tj-tuning">
      <span className="tj-tuning-label">Tuning</span>
      <span className="tj-tag" data-verified={tone.tuningSource ? "" : undefined}>{tuning.name}</span>
      <SourceTag n={tone.tuningSource} />
      {tuning.strings.length > 0 && (
        <ul className="tj-cells tj-strings" aria-label="Strings, low to high">
          {tuning.strings.map((s, i) => (
            <li key={i} title={s.tuner ? `Tuners show ${s.tuner}` : undefined}>
              <span className="tj-cell-value">{s.note}</span>
              {s.tuner && <span className="tj-cell-name">{s.tuner}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ToneCard({
  tone,
  library = [],
  showWhy = false,
  knobStyle = "range",
  ampView = "graphic",
  onAmpView = () => {},
  tableView = false,
  media,
  actions,
  number,
}: {
  tone: ToneResult;
  /** Every source saved for this song across lookups; the ones not cited are listed under the cited ones. */
  library?: Source[];
  showWhy?: boolean;
  knobStyle?: KnobStyle;
  ampView?: AmpView;
  onAmpView?: (view: AmpView) => void;
  /** Every setting as a plain table instead of knobs. */
  tableView?: boolean;
  /** Cover art slot, rendered inside the first module. */
  media?: ReactNode;
  /** Buttons for this entry (image, refresh, delete). Omitted on Canvas. */
  actions?: ReactNode;
  /** Position in the library, for the "Tone 0001" strip. */
  number?: number;
}) {
  const view = instrumentView(tone);
  const cited = new Set(tone.sources.map((s) => s.url));
  const alsoFound = library.filter((s) => !cited.has(s.url));
  const { family } = view;
  const familyId = PARTS[partOf(tone)].family;
  const layoutOf = (b: InstrumentView) => layoutForControls(b.name, b.controls.map((c) => c.control), familyId)?.label;
  const { instrumentRows, interfaceRows, rest } = splitRows(tone);
  // The Bass Amp Designer module lists leftover rows itself; other families get their own module.
  const extras = family.plugins.includes("bassAmpDesigner") ? [] : rest;
  const instruments = view.instruments;
  const bestLabel = `Best ${family.noun}`;
  const setupItems = [
    [bestLabel, view.best],
    ["Pickups and tone knob", view.pickupsAndTone],
    [family.techniqueLabel, view.technique],
  ] as const;
  const facts = (
    <dl className="tj-facts">
      {setupItems.map(([label, value]) => (
        <div key={label}>
          <dt>{label}{label === bestLabel && <SourceTag n={view.bestSource} />}</dt>
          <dd className={value ? undefined : "tj-missing"}>{value || "Not returned"}</dd>
        </div>
      ))}
    </dl>
  );
  // A tone that lists its original rig can be dialed in with NAM captures instead of GarageBand's amp.
  const [rigChoice, setRig] = useState<RigChoice>("garageband");
  const rig: RigChoice = tone.realRig?.length ? rigChoice : "garageband";
  const plugins = rig === "nam" ? (["nam", ...family.plugins.filter((id) => id === "pedalboard")] as const) : family.plugins;
  const p = view.listed ? provenance(tone) : null;
  const share = p && p.total ? p.documented / p.total : 0;
  let n = 0;
  const step = () => String(++n).padStart(2, "0");

  return (
    <TableViewContext.Provider value={tableView}>
    <div className="tj-sheet">
      <div className="tj-col tj-col-aside" data-tone="rose">
        <Band tone="rose" as="h2">{tone.song}</Band>

        <Module tone="rose" icon="note" title={number ? `Tone ${toneNumber(number)}` : "Tone"} aside={tone.artist} footer={actions}>
          {media}
          <p className="tj-sheet-artist"><span className="tj-sheet-song">{tone.song}</span> by {tone.artist}</p>
          <Tuning tone={tone} />
          {tone.caveat && <p className="tj-caveat">{tone.caveat}</p>}
        </Module>

        <Module tone="rose" icon="eye" title="What it sounds like">
          <p className="tj-lead">{tone.summary}</p>
        </Module>

        {p && (
          <Module tone="rose" icon="check" title="How sure is this">
            <div className="tj-meter-row">
              <Meter value={share} label={`${p.documented} of ${p.total} settings documented`} />
              <span className="tj-meter-text">{p.documented} of {p.total} documented</span>
            </div>
            <p className="tj-note">
              Settings with a green <span className="tj-documented"><PixelIcon name="check" /></span> cite a source below. No check means a starting point to adjust by ear. Refresh only changes a setting when it finds a source for it. Dimmed “—” controls have no setting.
            </p>
          </Module>
        )}
      </div>

      <div className="tj-col tj-col-main" data-tone="olive">
        <Band tone="olive" as="h2">Signal chain</Band>

        {instruments.length > 0 ? (
          <Tabs key={`${tone.song}|${tone.artist}|${familyId}`} defaultValue={0} className="tj-tabs-root">
            <Module
              tone="olive"
              icon="note"
              title={<><span className="tj-module-num">{step()}</span>{capital(family.noun)}</>}
              aside="Pickups and knobs on the instrument"
              tabs={
                <TabsList className="tj-tabs" aria-label={`Your ${family.plural}`}>
                  {instruments.map((b, i) => (
                    <TabsTrigger key={i} value={i} className="tj-tab" title={plateTitle(b, familyId)}>
                      {tabTitle(b, familyId)}
                      {i === 0 && <span className="tj-best">Best</span>}
                    </TabsTrigger>
                  ))}
                </TabsList>
              }
            >
              {instruments.map((b, i) => (
                <TabsContent key={i} value={i} className="tj-tab-panel">
                  {/* An instrument with no spec in shared/my-instruments.ts gets the plate on its own. */}
                  {specForLayout(layoutOf(b)) ? (
                    <InstrumentCard layout={layoutOf(b)} settings={b} family={familyId} showWhy={showWhy} knobStyle={knobStyle} />
                  ) : (
                    <ControlPlate settings={b} family={familyId} showWhy={showWhy} knobStyle={knobStyle} />
                  )}
                </TabsContent>
              ))}
              <div className="tj-divider">
                <Strip>Playing notes</Strip>
                {facts}
              </div>
            </Module>
          </Tabs>
        ) : (
          <Module tone="olive" icon="note" title={<><span className="tj-module-num">{step()}</span>{capital(family.noun)}</>}>
            {facts}
            {instrumentRows.length > 0 && <div className="tj-divider"><KnobRow rows={instrumentRows} knobStyle={knobStyle} showWhy={showWhy} /></div>}
            <p className="tj-note">This tone was saved before per-control {family.noun} settings existed. Use Refresh to get a setting for every knob and the pickup selector.</p>
          </Module>
        )}

        {interfaceRows.length > 0 && (
          <Module tone="olive" icon="jack" title={<><span className="tj-module-num">{step()}</span>Scarlett Solo input</>}>
            <KnobRow rows={interfaceRows} knobStyle={knobStyle} showWhy={showWhy} />
          </Module>
        )}

        {tone.realRig?.length ? <SegmentedTabs label="Dial in the amp with" className="tj-amp-view" value={rig} onChange={setRig} options={RIG_CHOICES} /> : null}

        {plugins.map((id) => {
          const RigModule = RIG_MODULES[id];
          return <RigModule key={id} tone={tone} num={step()} showWhy={showWhy} knobStyle={knobStyle} ampView={ampView} onAmpView={onAmpView} rig={rig} />;
        })}

        {extras.length > 0 && (
          <Module tone="olive" icon="list" title={<><span className="tj-module-num">{step()}</span>Also in GarageBand</>}>
            <KnobRow rows={extras} knobStyle={knobStyle} showWhy={showWhy} />
          </Module>
        )}

        {family.altAmp && tone.altAmp && (
          <Module tone="olive" icon="amp" title={<><span className="tj-module-num">{step()}</span>{tone.altAmp.name}</>} aside={tone.altAmp.caveat}>
            <KnobRow rows={tone.altAmp.rows} knobStyle={knobStyle} showWhy={false} />
          </Module>
        )}
      </div>

      {tone.sources.length + alsoFound.length > 0 && (
        <div className="tj-col tj-col-aside tj-sheet-sources" data-tone="rose">
          <Module
            tone="rose"
            icon="list"
            title="Sources"
            aside={alsoFound.length ? `${tone.sources.length} cited · ${alsoFound.length} saved` : `${tone.sources.length} cited`}
            bodyClassName="tj-module-body-flush"
          >
            <ol className="tj-sources">
              {tone.sources.map((s, i) => (
                <li key={i}>
                  <span className="tj-source-num">{String(i + 1).padStart(2, "0")}</span>
                  {s.url === "#context" ? <span>{s.title}</span> : <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>}
                </li>
              ))}
            </ol>
            {alsoFound.length > 0 && (
              <details className="tj-sources-more">
                <summary>Also found, not cited ({alsoFound.length}). Refresh starts from these.</summary>
                <ul className="tj-sources">
                  {alsoFound.map((s) => (
                    <li key={s.url}>
                      <span className="tj-source-num">··</span>
                      <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Module>
        </div>
      )}
    </div>
    </TableViewContext.Provider>
  );
}
