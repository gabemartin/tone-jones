import { useEffect, useMemo, useState } from "react";
import type { CacheEntry } from "../../../shared/types";
import type { Gear } from "../../../shared/gear";
import { DEFAULT_SETUP } from "../../../shared/default-gear";
import { PARTS, partOf } from "../../../shared/parts";
import { buildBrief, KIT, MIN_SOURCES, publicUrl } from "../../../shared/agent-brief";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SegmentedTabs } from "@/components/SegmentedTabs";
import { PixelIcon } from "@/components/PixelIcon";
import { STATIC } from "../mode";

type Scope = "song" | "library";

/** Copy text, falling back to a hidden textarea where the Clipboard API isn't allowed (plain http on a phone). */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const songKey = () => (location.hash.startsWith("#/song/") ? decodeURIComponent(location.hash.slice(7)) : null);

/** Starting requests, so asking for the common things is one tap. */
function suggestions(focus: CacheEntry | null) {
  return [
    ...(focus
      ? [{ label: "Extend this tone", text: `Extend the saved ${PARTS[partOf(focus.request)].toneNoun} tone for "${focus.request.song}" by ${focus.request.artist}: find sources it doesn't have yet, confirm or correct the inferred settings, and fill any gaps.` }]
      : []),
    { label: "Add a song", text: "Add a new tone: <song> by <artist>, <bass | rhythm | lead> part." },
    { label: "Add a guitar", text: "Add an instrument to my gear: <make and model>, <pickups>, <knobs and switches>, <strings>, <scale>." },
    { label: "Add a gear set", text: "Add a gear set called <name>: <instruments, interface, amp or plug-ins>. Keep my current gear as it is." },
  ];
}

/**
 * Ask AI: a research brief for any chat assistant, on every page. It carries the data model, the gear,
 * every saved tone (and the open song in full), and asks for a change set that `npm run apply` saves.
 */
export function AgentBriefButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="tj-nav-btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="tj-nav-ico"><PixelIcon name="doc" /></span>
        <span>Ask AI</span>
      </button>
      <AgentBriefDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function AgentBriefDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [entries, setEntries] = useState<CacheEntry[] | null>(null);
  const [gear, setGear] = useState<Gear>(DEFAULT_SETUP);
  const [key, setKey] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>("library");
  const [request, setRequest] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  // Load fresh on every open, so the brief matches what's saved right now.
  useEffect(() => {
    if (!open) return;
    const k = songKey();
    setKey(k);
    setScope(k ? "song" : "library");
    setStatus(null);
    fetch(STATIC ? `${import.meta.env.BASE_URL}${KIT.catalog}` : "/api/cache")
      .then((r) => r.json())
      .then((list: CacheEntry[]) => setEntries(list))
      .catch(() => setEntries([]));
    if (!STATIC) fetch("/api/gear").then((r) => (r.ok ? r.json() : null)).then((g: Gear | null) => g && setGear(g)).catch(() => {});
  }, [open]);

  const focus = (key && entries?.find((e) => e.key === key)) || null;
  const useFocus = scope === "song" && !!focus;
  const text = useMemo(
    () => (entries ? buildBrief({ entries, gear, focus: useFocus ? focus : null, request }) : ""),
    [entries, gear, focus, useFocus, request],
  );
  const link = publicUrl(useFocus && focus ? KIT.song(focus.key) : KIT.brief);
  const short = `Read ${link} and follow it exactly (at least ${MIN_SOURCES} sources; reply with a change set).\n\nMy request: ${request.trim() || "<write it here>"}`;
  const fileName = `tone-jones-brief${useFocus && focus ? `-${focus.key}` : ""}.md`;
  const tokens = Math.round(text.length / 4 / 1000);

  async function copy(value: string, what: string) {
    setStatus((await copyText(value)) ? `Copied the ${what}. Paste it into any chat.` : "Couldn't copy. Use Download instead.");
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="tj-dialog sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Ask an AI</DialogTitle>
          <DialogDescription>
            Copies a research brief for any chat assistant (Claude, ChatGPT, Gemini), no login needed. It explains how Tone Jones stores data, lists your gear and saved tones, and asks for at least {MIN_SOURCES} sources. The reply ends in a change set you can apply.
          </DialogDescription>
        </DialogHeader>
        <form className="tj-dialog-form" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); void copy(text, "brief"); }}>
          <div className="tj-dialog-body">
            {focus && (
              <SegmentedTabs
                label="What the brief covers"
                value={scope}
                onChange={setScope}
                options={[
                  { value: "song", label: `This song: ${focus.request.song}` },
                  { value: "library", label: "Whole library" },
                ]}
              />
            )}
            <div className="tj-label">
              <label htmlFor="tj-brief-request">Your request <span className="tj-optional">optional; you can also type it in the chat</span></label>
              <textarea id="tj-brief-request" className="tj-field" rows={3} value={request} onChange={(e) => setRequest(e.target.value)} placeholder="What should the AI find, add or change?" />
              <span className="tj-brief-chips">
                {suggestions(useFocus ? focus : null).map((s) => (
                  <Button key={s.label} type="button" variant="outline" size="sm" onClick={() => setRequest(s.text)}>{s.label}</Button>
                ))}
              </span>
            </div>
            <p className="tj-field-hint">
              {entries ? `${entries.length} saved tones${useFocus && focus ? `, "${focus.request.song}" in full with its cached sources` : ""}. About ${tokens}k tokens.` : "Loading saved tones…"}
            </p>
            <div className="tj-label">
              <span>For assistants that can open links</span>
              <span className="tj-field-hint">
                A short prompt pointing at the public copy: <a href={link} target="_blank" rel="noreferrer">{link.replace(/^https:\/\//, "")}</a>
                {!STATIC && " (has published songs and the default gear only; it updates when you publish)"}
              </span>
            </div>
            <p className="tj-field-hint">
              Then paste the reply into a file and run <code>npm run apply -- reply.md</code>, or paste it into Claude Code or Cursor and ask it to apply the change set. Nothing is saved until it passes the checks.
            </p>
          </div>
          {status && <p role="status" className="tj-field-hint">{status}</p>}
          <div className="tj-dialog-foot">
            <Button type="button" variant="outline" disabled={!entries} onClick={() => download(fileName, text)}>Download</Button>
            <Button type="button" variant="outline" onClick={() => void copy(short, "short prompt")}>Copy short prompt</Button>
            <span className="tj-dialog-spacer" />
            <Button type="submit" data-primary="" disabled={!entries}>Copy brief</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
