import { useCallback, useEffect, useState } from "react";
import { StemMixer, type StemSource } from "./stem-mixer";

export type StemMixerState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; mixer: StemMixer };

/**
 * Loads a set of stems into a StemMixer and exposes its transport to React.
 * The mixer is rebuilt only when the stem sources change.
 */
export function useStemMixer(stems: StemSource[]) {
  const [state, setState] = useState<StemMixerState>({ status: "loading" });
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const key = JSON.stringify(stems);

  useEffect(() => {
    const abort = new AbortController();
    let mixer: StemMixer | undefined;
    setState({ status: "loading" });
    setPlaying(false);
    setPosition(0);
    StemMixer.load(stems, abort.signal).then(
      (loaded) => {
        mixer = loaded;
        mixer.onEnded = () => {
          setPlaying(false);
          setPosition(0);
        };
        setState({ status: "ready", mixer });
      },
      (err: unknown) => {
        if (!abort.signal.aborted) setState({ status: "error", message: err instanceof Error ? err.message : String(err) });
      },
    );
    return () => {
      abort.abort();
      mixer?.dispose();
    };
    // `key` stands in for `stems`, so a new array with the same sources doesn't reload audio.
  }, [key]);

  const mixer = state.status === "ready" ? state.mixer : undefined;

  // Follow the playhead once per frame while playing.
  useEffect(() => {
    if (!mixer || !playing) return;
    let frame = requestAnimationFrame(function tick() {
      setPosition(mixer.position);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [mixer, playing]);

  const toggle = useCallback(() => {
    if (!mixer) return;
    if (mixer.playing) mixer.pause();
    else mixer.play();
    setPlaying(mixer.playing);
    setPosition(mixer.position);
  }, [mixer]);

  const seek = useCallback(
    (time: number) => {
      if (!mixer) return;
      mixer.seek(time);
      setPosition(mixer.position);
    },
    [mixer],
  );

  return { state, mixer, playing, position, duration: mixer?.duration ?? 0, toggle, seek };
}
