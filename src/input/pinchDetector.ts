import { FINGERS, type Finger } from '../core/handLayout.ts';
import { FINGERTIP, type HandLandmarks, LANDMARK } from '../vision/landmarks.ts';

export interface PinchEvent {
  type: 'press' | 'release';
  finger: Finger;
  /** On the `performance.now()` timeline (ms). */
  at: number;
}

/** Thumb-to-fingertip distance per finger, as a fraction of palm length. */
export type PinchDistances = Record<Finger, number>;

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
  active: Finger | null = null;
  distances: PinchDistances | null = null;
  private lastSeen = Number.NEGATIVE_INFINITY;
  private readonly pressAt: number;

  constructor(pressAt: number) {
    this.pressAt = pressAt;
  }

  /** Only `fingers` can start a pinch, so an unused neighbour never steals one. */
  update(
    landmarks: HandLandmarks,
    aspect: number,
    at: number,
    fingers: readonly Finger[] = FINGERS,
  ): PinchEvent[] {
    const previous = at - this.lastSeen <= LOST_HAND_GRACE ? this.distances : null;
    const previousAt = this.lastSeen;
    const current = pinchDistances(landmarks, aspect);
    this.distances = current;
    this.lastSeen = at;

    const crossing = (finger: Finger, threshold: number) =>
      previous ? crossingTime(previous[finger], current[finger], threshold, previousAt, at) : at;

    const events: PinchEvent[] = [];
    const nearest = nearestFinger(current, fingers);
    const touching = nearest !== null && current[nearest] < this.pressAt;

    if (this.active !== null) {
      const opened = current[this.active] > this.pressAt * RELEASE_RATIO;
      const switched =
        touching &&
        nearest !== this.active &&
        current[this.active] - current[nearest] > SWITCH_MARGIN;
      if (opened || switched) {
        const releasedAt = opened ? crossing(this.active, this.pressAt * RELEASE_RATIO) : at;
        events.push({ type: 'release', finger: this.active, at: releasedAt });
        this.active = null;
      }
    }
    if (this.active === null && touching) {
      this.active = nearest;
      events.push({ type: 'press', finger: nearest, at: crossing(nearest, this.pressAt) });
    }
    return events;
  }

  /** Call when the hand is not in the frame. */
  lost(at: number): PinchEvent[] {
    if (at - this.lastSeen <= LOST_HAND_GRACE) return [];
    this.distances = null;
    if (this.active === null) return [];
    const finger = this.active;
    this.active = null;
    return [{ type: 'release', finger, at }];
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
  const distance = (finger: Finger) => between(LANDMARK.thumbTip, FINGERTIP[finger]) / palm;
  return { 0: distance(0), 1: distance(1), 2: distance(2), 3: distance(3) };
}

function nearestFinger(distances: PinchDistances, fingers: readonly Finger[]): Finger | null {
  let nearest: Finger | null = null;
  for (const finger of fingers) {
    if (nearest === null || distances[finger] < distances[nearest]) nearest = finger;
  }
  return nearest;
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
