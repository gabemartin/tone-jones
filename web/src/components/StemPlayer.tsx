import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { partMix } from "@/audio/stem-mixer";
import { useStemMixer } from "@/audio/useStemMixer";

export type StemTrack = { src: string; offset?: number };

/** Mix positions near the middle snap to the full song, so it's easy to land on. */
const CENTER_SNAP = 0.05;

const formatTime = (seconds: number) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Plays an isolated part (bass, rhythm or lead) against the song's backing track
 * in sync. One slider moves from the backing alone, through the full song, to the
 * isolated part alone.
 */
export function StemPlayer({
  label,
  isolated,
  backing,
  className,
}: {
  /** The isolated part's name, e.g. "Bass". */
  label: string;
  isolated: StemTrack;
  backing: StemTrack;
  className?: string;
}) {
  const { state, mixer, playing, position, duration, toggle, seek } = useStemMixer([
    { id: "part", ...isolated },
    { id: "backing", ...backing },
  ]);
  const [mix, setMix] = useState(0);

  useEffect(() => {
    if (!mixer) return;
    const gains = partMix(mix);
    mixer.setGain("part", gains.part);
    mixer.setGain("backing", gains.backing);
  }, [mixer, mix]);

  const ready = state.status === "ready";

  return (
    <div className={cn("tj-stem-player flex flex-col gap-4", className)}>
      <div className="flex items-center gap-3">
        <Button size="icon-lg" onClick={toggle} disabled={!ready} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <Pause /> : <Play />}
        </Button>
        <input
          type="range"
          className="min-w-0 flex-1 accent-primary"
          aria-label="Song position"
          min={0}
          max={duration || 1}
          step={0.1}
          value={position}
          disabled={!ready}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
          {state.status === "loading" && "Loading…"}
          {state.status === "error" && "Couldn't load"}
          {ready && `${formatTime(position)} / ${formatTime(duration)}`}
        </span>
      </div>

      {state.status === "error" && <p className="text-sm text-destructive">{state.message}</p>}

      <label className="flex flex-col gap-1">
        <input
          type="range"
          className="w-full accent-primary"
          aria-label={`Mix from backing only to ${label} only`}
          min={-1}
          max={1}
          step={0.01}
          value={mix}
          onChange={(e) => {
            const value = Number(e.target.value);
            setMix(Math.abs(value) < CENTER_SNAP ? 0 : value);
          }}
          onDoubleClick={() => setMix(0)}
        />
        <span className="grid grid-cols-3 text-xs text-muted-foreground">
          <span>Backing only</span>
          <span className="text-center">Full song</span>
          <span className="text-right">{label} only</span>
        </span>
      </label>
    </div>
  );
}
