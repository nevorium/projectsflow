import type { Lane } from '../core/lanes.ts';

export interface LaneEvent {
  /** A lane can be pressed again while held, by another finger or hand. */
  type: 'press' | 'release';
  lane: Lane;
  /** When it physically happened, on the `performance.now()` timeline (ms). */
  at: number;
}

export type LaneListener = (event: LaneEvent) => void;

/**
 * Anything that can play the game. Implement this to add a new controller; the rest of the game
 * does not need to change.
 */
export interface InputSource {
  /**
   * Longest expected gap, in seconds, between an event happening and it being reported.
   * The game waits this long before calling a note missed.
   */
  readonly reportingDelay: number;
  /** Starts reporting. Returns a function that stops. */
  listen(listener: LaneListener): () => void;
}
