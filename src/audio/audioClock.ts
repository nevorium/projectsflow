const SMOOTHING = 0.05;
/** Bigger jumps than this are real (a device change, a stall), not jitter. */
const SNAP_THRESHOLD = 0.05;

/**
 * Maps `performance.now()` to the audio the player is hearing right now.
 *
 * Input events are stamped on the performance timeline and music plays on the AudioContext
 * timeline. Browsers report the pair of times together, but with a few milliseconds of jitter that
 * would make notes shiver, so the difference between the two clocks is smoothed.
 */
export class AudioClock {
  private readonly context: AudioContext;
  private skew: number | null = null;

  constructor(context: AudioContext) {
    this.context = context;
  }

  /** Call once per frame. */
  sync(): void {
    const measured = this.measureSkew();
    if (this.skew === null || Math.abs(measured - this.skew) > SNAP_THRESHOLD) {
      this.skew = measured;
    } else {
      this.skew += (measured - this.skew) * SMOOTHING;
    }
  }

  /** Context time audible at `performanceTime` (ms), in seconds. */
  contextTimeAt(performanceTime: number): number {
    if (this.skew === null) this.sync();
    return performanceTime / 1000 + (this.skew ?? 0);
  }

  private measureSkew(): number {
    const { contextTime, performanceTime } = this.context.getOutputTimestamp();
    if (contextTime && performanceTime) return contextTime - performanceTime / 1000;
    // Not playing yet: estimate from the latency the browser reports.
    const latency = this.context.outputLatency || this.context.baseLatency || 0;
    return this.context.currentTime - latency - performance.now() / 1000;
  }
}
