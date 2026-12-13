import type { ReactNode } from "react";
import type { Source, ToneResult } from "../../../shared/types";
import { layoutForControls } from "../../../shared/basses";
import { splitTone, startingPatch } from "../../../shared/garageband";
import { GarageBandAmpPanel } from "./GarageBandAmp";
import { BassPlate, plateTitle, tabTitle } from "./BassPlate";
import { BassIllustration } from "./BassIllustration";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatKnob, type Knob } from "../../../shared/knob";
import { KnobDial, type KnobStyle } from "./KnobDial";
import { Band, Meter, Module, Strip } from "./Module";
import { PixelIcon } from "./PixelIcon";
import { FitWidth } from "./FitWidth";
import { provenance, toneNumber } from "@/setup-preview";

/** Primary text + optional equivalent, all derived from the data. */
function Value({ knob, value }: { knob?: Knob; value?: string }) {
  const f = knob ? formatKnob(knob) : { primary: value ?? "", secondary: "" };
  return (
    <div className="tj-value">
      <span className="tj-value-main">{f.primary}</span>
      {f.secondary && <span className="tj-value-alt">{f.secondary}</span>}
      {knob && value && <span className="tj-value-alt">· {value}</span>}
    </div>
  );
}

export type { KnobStyle };

/** Green marker for a setting a cited source states; unmarked settings are inferred. */
function SourceTag({ n }: { n: number }) {
  return (
    <span title={`Documented: source [${n}]`} className="tj-documented">
      <PixelIcon name="check" /> documented [{n}]
    </span>
  );
}

/** Quiet marker for a setting no source states: a starting point, adjust by ear. */
function InferredTag() {
  return (
    <span title="Inferred: no cited source states this. A starting point, adjust by ear." className="tj-inferred">
      inferred
    </span>
  );
}

/** Every setting says where it came from: documented [n] or inferred. */
function Provenance({ n }: { n?: number }) {
  return n ? <SourceTag n={n} /> : <InferredTag />;
}

/** Tuning isn't researched: unsourced means assumed (usually standard), shown quietly. */
function Tuning({ tuning, source }: { tuning?: string; source?: number }) {
  const label = tuning?.replace(/^unverified:\s*/i, "").trim();
  if (!label) return null;
  return (
    <p className="tj-tuning">
      <span className="tj-tuning-label">Tuning</span>
      {source ? (
        <>
          <span className="tj-tag" data-verified="">{label}</span>
          <SourceTag n={source} />
        </>
      ) : (
        <span className="tj-tag" title="Assumed, not looked up">{label} · assumed</span>
      )}
    </p>
  );
}

function KnobRow({ rows, knobStyle, showWhy }: { rows: { parameter: string; value?: string; detail?: string; why?: string; knob?: Knob; source?: number }[]; knobStyle: KnobStyle; showWhy: boolean }) {
  return (
    <ul className="tj-knobs">
      {rows.map((r) => (
        <li key={r.parameter}>
          {r.knob && <KnobDial knob={r.knob} style={knobStyle} />}
          <div className="tj-knob-text">
            <div className="tj-knob-name">{r.parameter}<Provenance n={r.source} /></div>
            <Value knob={r.knob} value={r.value} />
            {r.detail && <div className="tj-knob-detail">{r.detail}</div>}
            {showWhy && r.why && <div className="tj-knob-why">{r.why}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ToneCard({
  tone,
  library = [],
  showWhy = false,
  knobStyle = "range",
  media,
  actions,
  number,
}: {
  tone: ToneResult;
  /** Every source saved for this song across lookups; the ones not cited are listed under the cited ones. */
  library?: Source[];
  showWhy?: boolean;
  knobStyle?: KnobStyle;
  /** Cover art slot, rendered inside the first module. */
  media?: ReactNode;
  /** Buttons for this entry (image, refresh, delete). Omitted on Canvas. */
  actions?: ReactNode;
  /** Position in the library, for the "Tone 0001" strip. */
  number?: number;
}) {
  const { setup } = tone;
  const cited = new Set(tone.sources.map((s) => s.url));
  const alsoFound = library.filter((s) => !cited.has(s.url));
  const { gb, bassRows, interfaceRows, other } = splitTone(tone);
  const start = startingPatch(gb);
  const basses = tone.bassSettings ? [tone.bassSettings].flat() : [];
  const setupItems = [
    ["Best bass", setup.bestBass],
    ["Pickups and tone knob", setup.pickupsAndTone],
    ["Damping and technique", setup.dampingAndTechnique],
  ] as const;
  const p = Array.isArray(tone.bassSettings) ? provenance(tone) : null;
  const share = p && p.total ? p.documented / p.total : 0;
  let n = 0;
  const step = () => String(++n).padStart(2, "0");

  return (
    <div className="tj-sheet">
      <div className="tj-col tj-col-aside" data-tone="rose">
        <Band tone="rose" as="h2">{tone.song}</Band>

        <Module tone="rose" icon="note" title={number ? `Tone ${toneNumber(number)}` : "Tone"} aside={tone.artist} footer={actions}>
          {media}
          <p className="tj-sheet-artist"><span className="tj-sheet-song">{tone.song}</span> by {tone.artist}</p>
          <Tuning tuning={tone.tuning} source={tone.tuningSource} />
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
              Settings marked <span className="tj-documented"><PixelIcon name="check" /> documented [n]</span> cite a source below. Settings marked <span className="tj-inferred">inferred</span> (or a blue reading on the plates and amp) are a starting point to adjust by ear. Refresh only changes a setting when it finds a source for it. Dimmed “—” controls have no setting.
            </p>
          </Module>
        )}
      </div>

      <div className="tj-col tj-col-main" data-tone="olive">
        <Band tone="olive" as="h2">Signal chain</Band>

        {basses.length > 0 ? (
          <Tabs key={`${tone.song}|${tone.artist}`} defaultValue={0} className="tj-tabs-root">
            <Module
              tone="olive"
              icon="note"
              title={<><span className="tj-module-num">{step()}</span>Bass</>}
              aside="Pickups and knobs on the instrument"
              tabs={
                <TabsList className="tj-tabs" aria-label="Your basses">
                  {basses.map((b, i) => (
                    <TabsTrigger key={i} value={i} className="tj-tab" title={plateTitle(b)}>
                      {tabTitle(b)}
                      {i === 0 && <span className="tj-best">Best</span>}
                    </TabsTrigger>
                  ))}
                </TabsList>
              }
            >
              {basses.map((b, i) => (
                <TabsContent key={i} value={i} className="tj-tab-panel">
                  <div className="tj-bass-setup">
                    <BassIllustration
                      className="tj-bass-figure"
                      layout={layoutForControls(b.bass, b.controls.map((control) => control.control))?.label}
                      settings={b}
                    />
                    <div className="tj-bass-plate">
                      <BassPlate settings={b} showWhy={showWhy} knobStyle={knobStyle} />
                    </div>
                  </div>
                </TabsContent>
              ))}
              <div className="tj-divider">
                <Strip>Playing notes</Strip>
                <dl className="tj-facts">
                  {setupItems.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}{label === "Best bass" && <Provenance n={setup.bestBassSource} />}</dt>
                      <dd className={value ? undefined : "tj-missing"}>{value || "Not returned"}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Module>
          </Tabs>
        ) : (
          <Module tone="olive" icon="note" title={<><span className="tj-module-num">{step()}</span>Bass</>}>
            <dl className="tj-facts">
              {setupItems.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}{label === "Best bass" && <Provenance n={setup.bestBassSource} />}</dt>
                  <dd className={value ? undefined : "tj-missing"}>{value || "Not returned"}</dd>
                </div>
              ))}
            </dl>
            {bassRows.length > 0 && <div className="tj-divider"><KnobRow rows={bassRows} knobStyle={knobStyle} showWhy={showWhy} /></div>}
            <p className="tj-note">This tone was saved before per-control bass settings existed. Use Refresh to get a setting for every knob and the pickup selector.</p>
          </Module>
        )}

        {interfaceRows.length > 0 && (
          <Module tone="olive" icon="jack" title={<><span className="tj-module-num">{step()}</span>Scarlett Solo input</>}>
            <KnobRow rows={interfaceRows} knobStyle={knobStyle} showWhy={showWhy} />
          </Module>
        )}

        <Module
          tone="olive"
          icon="amp"
          title={<><span className="tj-module-num">{step()}</span>GarageBand · Bass Amp Designer</>}
          aside={start ? "Hover a control for why. Dimmed: leave as loaded" : "Hover a control for why. Dimmed: leave at the preset"}
        >
          {gb.derived && (
            <p className="tj-note tj-note-top">
              This tone was saved before GarageBand-specific settings existed, so it's mapped from the generic settings. Use Refresh for settings written for the Bass Amp Designer.
            </p>
          )}
          {start && (
            <ol className="tj-gb-steps">
              <li>
                In the Library, open <b>{start.patch.category}</b> and pick <b>{start.patch.name}</b>.
              </li>
              {start.change.map((c) => (
                <li key={c.menu}>
                  In Bass Amp Designer, set the <b>{c.menu}</b> menu to <b>{c.to}</b>.
                </li>
              ))}
              <li>Set the lit controls below.</li>
            </ol>
          )}
          <FitWidth natural={1000}>
            <GarageBandAmpPanel gb={gb} showWhy={showWhy} />
          </FitWidth>
          {other.length > 0 && (
            <div className="tj-divider">
              <Strip>Also in GarageBand</Strip>
              <KnobRow rows={other} knobStyle={knobStyle} showWhy={showWhy} />
            </div>
          )}
        </Module>

        {tone.altAmp && (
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
  );
}
