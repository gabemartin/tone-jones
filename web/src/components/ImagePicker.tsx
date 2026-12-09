import { useEffect, useState } from "react";
import { Loader2Icon } from "lucide-react";
import type { CacheEntry, ImageCandidate } from "../../../shared/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const inputCls = "tj-field min-w-0 flex-1";

export function ImagePicker({
  entry,
  onClose,
  onSaved,
}: {
  entry: CacheEntry | null;
  onClose: () => void;
  onSaved: (entry: CacheEntry) => void;
}) {
  const [items, setItems] = useState<ImageCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!entry) return;
    const song = entry.request.song;
    const artist = entry.request.artist;
    let cancel = false;
    setItems([]);
    setError(null);
    setUrl("");
    setBusy(null);
    setLoading(true);
    fetch(`/api/images/search?song=${encodeURIComponent(song)}&artist=${encodeURIComponent(artist)}`)
      .then(async (res) => {
        const data: unknown = await res.json();
        if (!res.ok || !Array.isArray(data)) {
          const message = data && typeof data === "object" && "error" in data ? String(data.error) : "Search failed";
          throw new Error(message);
        }
        return data as ImageCandidate[];
      })
      .then((data) => {
        if (!cancel) setItems(data);
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof Error ? err.message : "Search failed");
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [entry]);

  async function choose(imageUrl: string, source: string) {
    if (!entry) return;
    setBusy(imageUrl);
    setError(null);
    try {
      const res = await fetch(`/api/cache/${encodeURIComponent(entry.key)}/image`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: imageUrl, source }),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const message = data && typeof data === "object" && "error" in data ? String(data.error) : "Could not save image";
        throw new Error(message);
      }
      onSaved(data as CacheEntry);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save image");
      setBusy(null);
    }
  }

  const song = entry?.request.song ?? "";
  const artist = entry?.request.artist ?? "";

  return (
    <Dialog open={entry !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Image for {song}</DialogTitle>
          <DialogDescription>
            {artist ? `${artist}. ` : ""}Pick a picture. It is downloaded and saved on this machine.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[58vh] overflow-y-auto pr-1">
          {loading && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          )}
          {!loading && items.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No images found. Paste a URL below.</p>
          )}
          {!loading && items.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  disabled={busy !== null}
                  onClick={() => choose(item.url, item.source)}
                  className="overflow-hidden rounded-lg text-left ring-1 ring-foreground/10 transition hover:ring-foreground/30 disabled:opacity-60"
                >
                  <span className="relative block aspect-square bg-muted">
                    <img src={item.thumb} alt="" className="size-full object-cover" />
                    {busy === item.url && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
                        <Loader2Icon className="size-6 animate-spin" />
                      </span>
                    )}
                  </span>
                  <span className="block px-2 py-1.5">
                    <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">{item.source}</span>
                    <span className="line-clamp-2 text-sm">{item.label}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {error && <p role="alert" className="tj-error">{error}</p>}

        <form
          className="tj-url-row"
          onSubmit={(e) => {
            e.preventDefault();
            const next = url.trim();
            if (next && !busy) choose(next, "URL");
          }}
        >
          <input
            className={inputCls}
            placeholder="Paste image URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-label="Image URL"
          />
          <Button type="submit" variant="outline" disabled={!url.trim() || busy !== null}>
            {busy !== null && busy === url.trim() ? "Saving…" : "Use URL"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
