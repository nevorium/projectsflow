import type { Lane } from '../core/lanes.ts';
import { type HandFrame, LANDMARK, type Point } from '../vision/landmarks.ts';
import type { InputSource, LaneEvent, LaneListener } from './inputSource.ts';
import { PinchDetector } from './pinchDetector.ts';

/** Furthest a wrist may move between frames and still be the same hand (fraction of image). */
const MAX_WRIST_JUMP = 0.3;

interface HandSlot {
  detector: PinchDetector;
  wrist: Point;
}

export interface HandFrameSource {
  subscribe(listener: (frame: HandFrame) => void): () => void;
}

/**
 * Plays with one or two hands. Either hand can press any lane; hands are followed by position
 * because the model's left/right label can flicker.
 */
export class HandInput implements InputSource {
  readonly reportingDelay = 0.2;
  private readonly slots: HandSlot[] = [];
  private readonly listeners = new Set<LaneListener>();
  private unsubscribe: (() => void) | null = null;
  private readonly source: HandFrameSource;
  private readonly pressAt: number;

  constructor(source: HandFrameSource, pressAt: number) {
    this.source = source;
    this.pressAt = pressAt;
  }

  listen(listener: LaneListener): () => void {
    this.listeners.add(listener);
    // One subscription however many listeners: a frame must move the detectors forward only once.
    this.unsubscribe ??= this.source.subscribe((frame) => {
      for (const event of this.process(frame)) {
        for (const listen of this.listeners) listen(event);
      }
    });
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size > 0) return;
      this.unsubscribe?.();
      this.unsubscribe = null;
    };
  }

  process({ hands, aspect, at }: HandFrame): LaneEvent[] {
    const heldBefore = this.heldLanes();
    const events: LaneEvent[] = [];
    const unmatched = new Set(this.slots);

    for (const landmarks of hands) {
      const wrist = landmarks[LANDMARK.wrist];
      if (!wrist) continue;
      const slot = this.matchSlot(wrist, unmatched);
      unmatched.delete(slot);
      slot.wrist = wrist;
      events.push(...slot.detector.update(landmarks, aspect, at));
    }
    for (const slot of unmatched) {
      events.push(...slot.detector.lost(at));
      if (slot.detector.gone) this.slots.splice(this.slots.indexOf(slot), 1);
    }
    return this.mergeHands(events, heldBefore);
  }

  private matchSlot(wrist: Point, free: ReadonlySet<HandSlot>): HandSlot {
    let best: HandSlot | null = null;
    let bestDistance = MAX_WRIST_JUMP;
    for (const slot of free) {
      const distance = Math.hypot(slot.wrist.x - wrist.x, slot.wrist.y - wrist.y);
      if (distance < bestDistance) {
        best = slot;
        bestDistance = distance;
      }
    }
    if (best) return best;
    const slot = { detector: new PinchDetector(this.pressAt), wrist };
    this.slots.push(slot);
    return slot;
  }

  private heldLanes(): Set<Lane> {
    return new Set(this.slots.flatMap(({ detector }) => detector.active ?? []));
  }

  /** While both hands pinch the same finger, only the last one to let go releases the lane. */
  private mergeHands(events: LaneEvent[], heldBefore: ReadonlySet<Lane>): LaneEvent[] {
    const heldNow = this.heldLanes();
    return events.filter(({ type, lane }) =>
      type === 'press' ? !heldBefore.has(lane) : !heldNow.has(lane),
    );
  }
}
