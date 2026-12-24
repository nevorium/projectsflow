import { AudioClock } from './audioClock.ts';

/** Plays one decoded song and answers "where in the song are we?" with input-grade precision. */
export class SongPlayer {
  readonly duration: number;
  private readonly context: AudioContext;
  private readonly buffer: AudioBuffer;
  private readonly clock: AudioClock;
  private readonly output: GainNode;
  private source: AudioBufferSourceNode | null = null;
  /** Context time at which song time is zero. */
  private origin = 0;
  private pausedAt = 0;

  constructor(context: AudioContext, buffer: AudioBuffer, volume: number) {
    this.context = context;
    this.buffer = buffer;
    this.duration = buffer.duration;
    this.clock = new AudioClock(context);
    this.output = new GainNode(context, { gain: volume });
    this.output.connect(context.destination);
  }

  get playing(): boolean {
    return this.source !== null;
  }

  /** Starts at `position`, after `leadIn` seconds during which song time runs up to it. */
  play(position: number, leadIn: number): void {
    this.stop();
    const startAt = this.context.currentTime + leadIn;
    this.origin = startAt - position;
    this.source = new AudioBufferSourceNode(this.context, { buffer: this.buffer });
    this.source.connect(this.output);
    this.source.start(startAt, Math.max(0, position));
  }

  pause(): void {
    if (!this.source) return;
    this.pausedAt = this.songTimeAt(performance.now());
    this.stop();
  }

  /** Continues from the pause, first replaying the approach so the player can get ready. */
  resume(leadIn: number): void {
    this.play(Math.max(0, this.pausedAt), leadIn);
  }

  /** Call once per frame while playing. */
  sync(): void {
    this.clock.sync();
  }

  /** Song time in seconds at a `performance.now()` moment. Negative during the lead-in. */
  songTimeAt(performanceTime: number): number {
    if (!this.source) return this.pausedAt;
    return this.clock.contextTimeAt(performanceTime) - this.origin;
  }

  dispose(): void {
    this.stop();
    this.output.disconnect();
  }

  private stop(): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = null;
  }
}
