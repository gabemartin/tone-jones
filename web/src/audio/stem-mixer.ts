/**
 * Plays several stems of one song in sample-accurate sync.
 *
 * Every stem is decoded up front into an AudioBuffer, and each play schedules
 * all of them on the same AudioContext clock tick, so they cannot drift apart
 * the way separate <audio> elements do. Each stem runs through its own GainNode,
 * which is how the mix is changed while playing.
 */

export type StemSource = {
  id: string;
  src: string;
  /** Seconds this stem runs late against the others. Corrects MP3 encoder padding if a pair ever needs it. */
  offset?: number;
};

type Stem = { id: string; buffer: AudioBuffer; offset: number; gain: GainNode };

/** Scheduling headroom so every source starts on the same future tick. */
const LOOKAHEAD = 0.05;
/** Time constant for gain moves, short enough to feel instant but free of clicks. */
const GAIN_SMOOTHING = 0.015;

export class StemMixer {
  private sources: AudioBufferSourceNode[] = [];
  /** Context time at which song position 0 played (or would have). */
  private startedAt = 0;
  private pausedAt = 0;
  playing = false;
  /** Fires when playback reaches the end of the song on its own. */
  onEnded?: () => void;

  private constructor(
    private readonly ctx: AudioContext,
    private readonly stems: Stem[],
    readonly duration: number,
  ) {}

  private get lastToEnd() {
    const ends = this.stems.map((s) => s.buffer.duration - s.offset);
    return ends.indexOf(this.duration);
  }

  static async load(defs: StemSource[], signal?: AbortSignal): Promise<StemMixer> {
    const ctx = new AudioContext();
    try {
      const stems = await Promise.all(
        defs.map(async ({ id, src, offset = 0 }) => {
          const res = await fetch(src, { signal });
          if (!res.ok) throw new Error(`Could not load ${src} (${res.status})`);
          const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
          const gain = ctx.createGain();
          gain.connect(ctx.destination);
          return { id, buffer, offset, gain };
        }),
      );
      const duration = Math.max(...stems.map((s) => s.buffer.duration - s.offset));
      return new StemMixer(ctx, stems, duration);
    } catch (err) {
      void ctx.close();
      throw err;
    }
  }

  get position(): number {
    if (!this.playing) return this.pausedAt;
    return Math.min(this.duration, Math.max(0, this.ctx.currentTime - this.startedAt));
  }

  play() {
    if (this.playing) return;
    void this.ctx.resume();
    const from = this.pausedAt >= this.duration ? 0 : this.pausedAt;
    const when = this.ctx.currentTime + LOOKAHEAD;
    const batch = this.stems.map(({ buffer, offset, gain }) => {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      const at = from + offset;
      if (at >= 0) source.start(when, at);
      else source.start(when - at);
      return source;
    });
    // The stem that runs longest decides when the song is over.
    batch[this.lastToEnd].onended = () => {
      if (this.sources !== batch) return; // stopped by pause or seek
      this.stopSources();
      this.playing = false;
      this.pausedAt = 0;
      this.onEnded?.();
    };
    this.sources = batch;
    this.startedAt = when - from;
    this.playing = true;
  }

  pause() {
    if (!this.playing) return;
    this.pausedAt = this.position;
    this.stopSources();
    this.playing = false;
  }

  seek(time: number) {
    const wasPlaying = this.playing;
    this.pause();
    this.pausedAt = Math.min(this.duration, Math.max(0, time));
    if (wasPlaying) this.play();
  }

  setGain(id: string, value: number) {
    const stem = this.stems.find((s) => s.id === id);
    stem?.gain.gain.setTargetAtTime(value, this.ctx.currentTime, GAIN_SMOOTHING);
  }

  dispose() {
    this.stopSources();
    this.playing = false;
    void this.ctx.close();
  }

  private stopSources() {
    const batch = this.sources;
    this.sources = [];
    for (const source of batch) {
      source.onended = null;
      source.stop();
    }
  }
}

/**
 * Gains for an isolated part and its backing track from one mix position:
 * -1 is backing only, 0 is the full song, 1 is the isolated part only.
 * In the full song the part plays at `partLevel`, its level in the original mix. Turning toward
 * either end fades one stem out and brings the other to full, on equal-power curves.
 */
export function partMix(position: number, partLevel: number) {
  const fadeOut = (amount: number) => Math.cos((Math.max(0, amount) * Math.PI) / 2);
  const fadeIn = (amount: number) => Math.sin((Math.max(0, amount) * Math.PI) / 2);
  return {
    part: position < 0 ? partLevel * fadeOut(-position) : partLevel + (1 - partLevel) * fadeIn(position),
    backing: fadeOut(position),
  };
}
