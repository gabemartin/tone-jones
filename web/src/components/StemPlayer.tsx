import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { KnobSlider } from "@/components/watermelon/knob-slider";
import { partMix } from "@/audio/stem-mixer";
import { useStemMixer } from "@/audio/useStemMixer";

export type StemTrack = { src: string; offset?: number };

/** Dial steps on each side of the full song. The dial reads -MIX_STEPS (backing only) to MIX_STEPS (part only). */
const MIX_STEPS = 10;
const DIAL_SIZE = 240;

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
  partLevel,
  onPartLevelChange,
  className,
}: {
  /** The isolated part's name, e.g. "Bass". */
  label: string;
  isolated: StemTrack;
  backing: StemTrack;
  /** The part's level (0-1) in "Full song"; see `partLevel` in shared/stems.ts. */
  partLevel: number;
  /** Shows a control for `partLevel` when given. */
  onPartLevelChange?: (level: number) => void;
  className?: string;
}) {
  const { state, mixer, playing, position, duration, toggle, seek } = useStemMixer([
    { id: "part", ...isolated },
    { id: "backing", ...backing },
  ]);
  const [mix, setMix] = useState(0);
  const gains = partMix(mix / MIX_STEPS, partLevel);
  const mixName = mix === 0 ? "Full song" : mix === MIX_STEPS ? `${label} only` : mix === -MIX_STEPS ? "Backing only" : mix > 0 ? `More ${label.toLowerCase()}` : "More backing";

  useEffect(() => {
    if (!mixer) return;
    mixer.setGain("part", gains.part);
    mixer.setGain("backing", gains.backing);
  }, [mixer, gains.part, gains.backing]);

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

      <div className="flex flex-col items-center gap-2">
        <KnobSlider
          value={mix}
          onChange={setMix}
          min={-MIX_STEPS}
          max={MIX_STEPS}
          size={DIAL_SIZE}
          sweep={300}
          label={`Mix from backing only to ${label} only`}
          valueText={mixName}
        >
          <div className="flex flex-col items-center gap-1 text-center text-neutral-600 dark:text-neutral-300">
            <span className="text-base font-semibold">{mixName}</span>
            <span className="font-mono text-[0.7rem] tabular-nums text-muted-foreground">
              {label} {Math.round(gains.part * 100)} · Backing {Math.round(gains.backing * 100)}
            </span>
          </div>
        </KnobSlider>
        <span className="flex w-full justify-between text-xs text-muted-foreground" style={{ maxWidth: DIAL_SIZE }}>
          <span>Backing</span>
          <button type="button" className="underline-offset-2 hover:underline" onClick={() => setMix(0)}>
            Full song
          </button>
          <span>{label}</span>
        </span>
      </div>

      {onPartLevelChange && (
        <label className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="shrink-0">{label} in full song</span>
          <input
            type="range"
            className="min-w-0 flex-1 accent-primary"
            min={0}
            max={1}
            step={0.05}
            value={partLevel}
            onChange={(e) => onPartLevelChange(Number(e.target.value))}
          />
          <span className="w-9 shrink-0 text-right font-mono tabular-nums">{Math.round(partLevel * 100)}%</span>
        </label>
      )}
    </div>
  );
}
