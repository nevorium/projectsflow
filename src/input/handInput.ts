import { FINGERS, type HandLayout, type Side } from '../core/handLayout.ts';
import type { Lane } from '../core/lanes.ts';
import {
  type HandFrame,
  type HandLandmarks,
  LANDMARK,
  type Point,
  type TrackedHand,
} from '../vision/landmarks.ts';
import type { InputSource, LaneEvent, LaneListener } from './inputSource.ts';
import { PinchDetector, type PinchEvent } from './pinchDetector.ts';

/** Furthest a wrist may move between frames and still be the same hand (fraction of image). */
const MAX_WRIST_JUMP = 0.3;
/** How many frames in a row must disagree before a hand changes side. */
const MAX_SIDE_CONFIDENCE = 8;

/** One hand followed from frame to frame. */
interface HandSlot {
  detector: PinchDetector;
  landmarks: HandLandmarks;
  wrist: Point;
  /** Running vote on the model's side label. Positive is right. */
  sideVote: number;
  side: Side;
  /** Fixed when the pinch starts, so letting go always releases the lane that was pressed. */
  heldLane: Lane | null;
}

/** A hand as the game understands it, for drawing. */
export type PlayingHand = Pick<HandSlot, 'landmarks' | 'side' | 'heldLane'>;

export interface PlayingHands {
  aspect: number;
  hands: readonly PlayingHand[];
}

export interface HandFrameSource {
  subscribe(listener: (frame: HandFrame) => void): () => void;
}

interface HandInputOptions {
  /** Thumb-to-fingertip distance that counts as a pinch, as a fraction of palm length. */
  pinchDistance: number;
  layout: HandLayout;
}

/** Plays with one or two hands. The layout decides which finger hits which lane. */
export class HandInput implements InputSource {
  readonly reportingDelay = 0.2;
  private readonly slots: HandSlot[] = [];
  private readonly laneListeners = new Set<LaneListener>();
  private readonly handListeners = new Set<(hands: PlayingHands) => void>();
  private unsubscribe: (() => void) | null = null;
  private readonly source: HandFrameSource;
  private readonly options: HandInputOptions;

  constructor(source: HandFrameSource, options: HandInputOptions) {
    this.source = source;
    this.options = options;
  }

  listen(listener: LaneListener): () => void {
    return this.addListener(this.laneListeners, listener);
  }

  /** Reports the hands in every frame, including frames in which nothing was pressed. */
  watch(listener: (hands: PlayingHands) => void): () => void {
    return this.addListener(this.handListeners, listener);
  }

  process({ hands, aspect, at }: HandFrame): LaneEvent[] {
    const missing = new Set(this.slots);
    const visible = hands.flatMap((hand) => this.follow(hand, missing) ?? []);
    settleSides(visible);

    const events: LaneEvent[] = [];
    for (const slot of visible) {
      const lanes = this.options.layout[slot.side];
      const fingers = FINGERS.filter((finger) => lanes[finger] !== null);
      const pinches = slot.detector.update(slot.landmarks, aspect, at, fingers);
      events.push(...this.toLaneEvents(slot, pinches));
    }
    for (const slot of missing) {
      events.push(...this.toLaneEvents(slot, slot.detector.lost(at)));
      if (slot.detector.gone) this.slots.splice(this.slots.indexOf(slot), 1);
    }

    for (const watch of this.handListeners) watch({ aspect, hands: visible });
    return events;
  }

  private addListener<T>(listeners: Set<T>, listener: T): () => void {
    listeners.add(listener);
    // One subscription however many listeners: a frame must move the detectors forward only once.
    this.unsubscribe ??= this.source.subscribe((frame) => {
      for (const event of this.process(frame)) {
        for (const listen of this.laneListeners) listen(event);
      }
    });
    return () => {
      listeners.delete(listener);
      if (this.laneListeners.size + this.handListeners.size > 0) return;
      this.unsubscribe?.();
      this.unsubscribe = null;
    };
  }

  /** Finds the slot this hand was in last frame, or starts a new one. */
  private follow({ landmarks, side }: TrackedHand, free: Set<HandSlot>): HandSlot | null {
    const wrist = landmarks[LANDMARK.wrist];
    if (!wrist) return null;
    const vote = side === 'right' ? 1 : -1;

    const slot = closestSlot(wrist, free);
    if (!slot) {
      const detector = new PinchDetector(this.options.pinchDistance);
      const created = { detector, landmarks, wrist, sideVote: vote, side, heldLane: null };
      this.slots.push(created);
      return created;
    }
    free.delete(slot);
    slot.landmarks = landmarks;
    slot.wrist = wrist;
    slot.sideVote = clamp(slot.sideVote + vote, MAX_SIDE_CONFIDENCE);
    if (slot.sideVote !== 0) slot.side = slot.sideVote > 0 ? 'right' : 'left';
    return slot;
  }

  private toLaneEvents(slot: HandSlot, pinches: readonly PinchEvent[]): LaneEvent[] {
    return pinches.flatMap(({ type, finger, at }): LaneEvent[] => {
      if (type === 'press') {
        const lane = this.options.layout[slot.side][finger];
        slot.heldLane = lane;
        return lane === null ? [] : [{ type, lane, at }];
      }
      const lane = slot.heldLane;
      slot.heldLane = null;
      // While both hands hold a lane, only the last one to let go releases it.
      const stillHeld = this.slots.some((other) => other.heldLane === lane);
      return lane === null || stillHeld ? [] : [{ type, lane, at }];
    });
  }
}

/** Two hands cannot be the same one; if their labels say so, go by where they are. */
function settleSides(slots: readonly HandSlot[]): void {
  const [a, b] = slots;
  if (!a || !b || a.side !== b.side) return;
  // The image is not mirrored, so the player's right hand is on its left.
  const aIsRight = a.wrist.x < b.wrist.x;
  setSide(a, aIsRight ? 'right' : 'left');
  setSide(b, aIsRight ? 'left' : 'right');
}

function setSide(slot: HandSlot, side: Side): void {
  slot.side = side;
  slot.sideVote = side === 'right' ? MAX_SIDE_CONFIDENCE : -MAX_SIDE_CONFIDENCE;
}

function closestSlot(wrist: Point, slots: ReadonlySet<HandSlot>): HandSlot | null {
  let closest: HandSlot | null = null;
  let closestDistance = MAX_WRIST_JUMP;
  for (const slot of slots) {
    const distance = Math.hypot(slot.wrist.x - wrist.x, slot.wrist.y - wrist.y);
    if (distance < closestDistance) {
      closest = slot;
      closestDistance = distance;
    }
  }
  return closest;
}

function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}
