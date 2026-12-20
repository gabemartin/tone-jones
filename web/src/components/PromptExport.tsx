import { useEffect, useMemo, useRef, useState } from "react";
import type { Gear } from "../../../shared/gear";
import { DEFAULT_SETUP } from "../../../shared/default-gear";
import { DEFAULT_PART, PART_IDS, PARTS, type Part } from "../../../shared/parts";
import { ASK_KINDS, MIN_SOURCES, OPEN_PATHS, agentPrompt, type AskKind } from "../../../shared/open-data";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SegmentedTabs } from "@/components/SegmentedTabs";
import { PixelIcon } from "@/components/PixelIcon";
import { STATIC } from "../mode";

/** Copy text, falling back to a selected textarea where the async clipboard isn't allowed. */
async function copyText(text: string, fallback: HTMLTextAreaElement | null) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!fallback) return false;
    fallback.focus();
    fallback.select();
    return document.execCommand("copy");
  }
}

/**
 * The nav's "AI prompt" button: builds a prompt any chat agent can follow to research a song tone,
 * an instrument or a gear set, with the data model and the exact JSON shape to answer in
 * (shared/open-data.ts). Works on the public site too; there it fits tones to the default gear.
 */
export function PromptExport() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<AskKind>("song");
  const [part, setPart] = useState<Part>(DEFAULT_PART);
  const [song, setSong] = useState("");
  const [artist, setArtist] = useState("");
  const [request, setRequest] = useState("");
  const [gear, setGear] = useState<Gear>(DEFAULT_SETUP);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const preview = useRef<HTMLTextAreaElement>(null);

  // Locally, fit the prompt to My gear; the public site has only the default set.
  useEffect(() => {
    if (!open || STATIC) return;
    fetch("/api/gear").then((r) => (r.ok ? r.json() : null)).then((g: Gear | null) => g && setGear(g)).catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  const text = useMemo(() => agentPrompt({ kind, part, song, artist, request, gear }), [kind, part, song, artist, request, gear]);
  const guide = `${import.meta.env.BASE_URL}${OPEN_PATHS.guide}`;

  async function copy() {
    setCopied((await copyText(text, preview.current)) ? "yes" : "no");
  }

  return (
    <>
      <button type="button" className="tj-nav-btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="tj-nav-ico"><PixelIcon name="doc" /></span>
        <span>AI prompt</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="tj-dialog tj-prompt-dialog sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Copy a prompt for any chat</DialogTitle>
            <DialogDescription>
              Paste it into any chat with your request. It asks for at least {MIN_SOURCES} cited sources and an answer in Tone Jones's exact data format.
            </DialogDescription>
          </DialogHeader>
          <div className="tj-dialog-form">
            <div className="tj-dialog-body">
              <div className="tj-label">
                <span>Add a</span>
                <SegmentedTabs label="What to add" value={kind} onChange={setKind} options={ASK_KINDS} />
              </div>
              {(kind === "song" || kind === "any") && (
                <>
                  <div className="tj-label">
                    <span>Part</span>
                    <SegmentedTabs label="Part" value={part} onChange={setPart} options={PART_IDS.map((p) => ({ value: p, label: PARTS[p].label }))} />
                  </div>
                  <div className="tj-prompt-row">
                    <label className="tj-label">
                      <span>Song <span className="tj-optional">optional</span></span>
                      <input className="tj-field" value={song} onChange={(e) => setSong(e.target.value)} />
                    </label>
                    <label className="tj-label">
                      <span>Artist <span className="tj-optional">optional</span></span>
                      <input className="tj-field" value={artist} onChange={(e) => setArtist(e.target.value)} />
                    </label>
                  </div>
                </>
              )}
              <label className="tj-label">
                <span>Your request <span className="tj-optional">optional</span></span>
                <textarea
                  className="tj-field"
                  rows={2}
                  value={request}
                  onChange={(e) => setRequest(e.target.value)}
                  placeholder={kind === "instrument" ? "My new Gibson SG Special, 2019" : kind === "gearSet" ? "A set built around a Höfner violin bass and an Ampeg B-15" : "Anything else the chat should know"}
                />
                <span className="tj-field-hint">Leave it blank to type your request in the chat instead.</span>
              </label>
              <label className="tj-label">
                <span>Prompt <span className="tj-optional">{text.length.toLocaleString()} characters</span></span>
                <textarea ref={preview} className="tj-field tj-prompt-preview" rows={8} value={text} readOnly />
                <span className="tj-field-hint">
                  {STATIC ? "Fits tones to the default gear set. " : "Fits tones to My gear. "}
                  <a className="tj-link" href={guide} target="_blank" rel="noreferrer">How Tone Jones stores data</a>
                </span>
              </label>
            </div>
            <div className="tj-dialog-foot">
              <span className="tj-foot-text" role="status">
                {copied === "yes" ? "Copied. Paste it into a chat." : copied === "no" ? "Couldn't copy. Select the prompt and copy it." : ""}
              </span>
              <span className="tj-dialog-spacer" />
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Close</Button>
              <Button type="button" data-primary="" onClick={copy}>
                <PixelIcon name={copied === "yes" ? "check" : "doc"} /> {copied === "yes" ? "Copied" : "Copy prompt"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
