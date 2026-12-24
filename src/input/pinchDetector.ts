import { LANES, type Lane } from '../core/lanes.ts';
import { FINGERTIP, type HandLandmarks, LANDMARK } from '../vision/landmarks.ts';
import type { LaneEvent } from './inputSource.ts';

/** Thumb-to-fingertip distance per lane, as a fraction of palm length. */
export type PinchDistances = Record<Lane, number>;

/** A pinch ends further out than it begins, so a trembling hand does not re-trigger. */
const RELEASE_RATIO = 1.45;
/** A closer finger takes over from the held one only when it is clearly closer. */
const SWITCH_MARGIN = 0.08;
/** Ride out short tracking dropouts (ms) before letting go. */
const LOST_HAND_GRACE = 150;
/** Palm length is about this many palm widths; keeps the scale stable when the palm tilts. */
const PALM_WIDTH_TO_LENGTH = 1.3;

/** Detects thumb pinches of a single hand and reports them with sub-frame timing. */
export class PinchDetector {
  /** Finger currently touching the thumb. */
  active: Lane | null = null;
  distances: PinchDistances | null = null;
  private lastSeen = Number.NEGATIVE_INFINITY;
  private readonly pressAt: number;

  constructor(pressAt: number) {
    this.pressAt = pressAt;
  }

  update(landmarks: HandLandmarks, aspect: number, at: number): LaneEvent[] {
    const previous = at - this.lastSeen <= LOST_HAND_GRACE ? this.distances : null;
    const previousAt = this.lastSeen;
    const current = pinchDistances(landmarks, aspect);
    this.distances = current;
    this.lastSeen = at;

    const crossing = (lane: Lane, threshold: number) =>
      previous ? crossingTime(previous[lane], current[lane], threshold, previousAt, at) : at;

    const events: LaneEvent[] = [];
    const nearest = LANES.reduce((a, b) => (current[b] < current[a] ? b : a));
    const touching = current[nearest] < this.pressAt;

    if (this.active !== null) {
      const opened = current[this.active] > this.pressAt * RELEASE_RATIO;
      const switched =
        touching &&
        nearest !== this.active &&
        current[this.active] - current[nearest] > SWITCH_MARGIN;
      if (opened || switched) {
        const releasedAt = opened ? crossing(this.active, this.pressAt * RELEASE_RATIO) : at;
        events.push({ type: 'release', lane: this.active, at: releasedAt });
        this.active = null;
      }
    }
    if (this.active === null && touching) {
      this.active = nearest;
      events.push({ type: 'press', lane: nearest, at: crossing(nearest, this.pressAt) });
    }
    return events;
  }

  /** Call when the hand is not in the frame. */
  lost(at: number): LaneEvent[] {
    if (at - this.lastSeen <= LOST_HAND_GRACE) return [];
    this.distances = null;
    if (this.active === null) return [];
    const lane = this.active;
    this.active = null;
    return [{ type: 'release', lane, at }];
  }

  get gone(): boolean {
    return this.distances === null;
  }
}

export function pinchDistances(landmarks: HandLandmarks, aspect: number): PinchDistances {
  const between = (a: number, b: number) => {
    const p = landmarks[a];
    const q = landmarks[b];
    if (!p || !q) return Number.POSITIVE_INFINITY;
    return Math.hypot((p.x - q.x) * aspect, p.y - q.y);
  };
  const palm = Math.max(
    between(LANDMARK.wrist, LANDMARK.middleKnuckle),
    between(LANDMARK.indexKnuckle, LANDMARK.pinkyKnuckle) * PALM_WIDTH_TO_LENGTH,
  );
  const distance = (lane: Lane) => between(LANDMARK.thumbTip, FINGERTIP[lane]) / palm;
  return { 0: distance(0), 1: distance(1), 2: distance(2), 3: distance(3) };
}

/** Linear estimate of when a value passed `threshold` between two samples. */
function crossingTime(
  before: number,
  after: number,
  threshold: number,
  beforeAt: number,
  afterAt: number,
): number {
  const progress = (threshold - before) / (after - before);
  return progress > 0 && progress < 1 ? beforeAt + progress * (afterAt - beforeAt) : afterAt;
}
