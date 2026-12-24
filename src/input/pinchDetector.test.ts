import { describe, expect, it } from 'vitest';
import type { HandLandmarks } from '../vision/landmarks.ts';
import { FIXTURE_ASPECT, INDEX_PINCH, OPEN_HAND, pinching } from './landmarkFixtures.ts';
import { PinchDetector, pinchDistances } from './pinchDetector.ts';

const PRESS_AT = 0.35;

describe('pinchDistances', () => {
  it('separates a real pinch from a real open hand', () => {
    expect(pinchDistances(INDEX_PINCH, FIXTURE_ASPECT)[0]).toBeLessThan(0.2);
    for (const distance of Object.values(pinchDistances(OPEN_HAND, FIXTURE_ASPECT))) {
      expect(distance).toBeGreaterThan(0.6);
    }
  });

  it('does not depend on how far the hand is from the camera', () => {
    const far = OPEN_HAND.map(({ x, y }) => ({ x: x * 0.4, y: y * 0.4 }));
    const near = pinchDistances(OPEN_HAND, FIXTURE_ASPECT);
    expect(pinchDistances(far, FIXTURE_ASPECT)[2]).toBeCloseTo(near[2]);
  });
});

describe('PinchDetector', () => {
  const update = (detector: PinchDetector, hand: HandLandmarks, at: number) =>
    detector.update(hand, FIXTURE_ASPECT, at);

  it.each([0, 1, 2, 3] as const)('reports a press and a release for finger %i', (finger) => {
    const detector = new PinchDetector(PRESS_AT);
    expect(update(detector, pinching(finger, 0), 0)).toEqual([]);
    expect(update(detector, pinching(finger, 1), 33)).toMatchObject([{ type: 'press', finger }]);
    expect(update(detector, pinching(finger, 1), 66)).toEqual([]);
    expect(update(detector, pinching(finger, 0), 99)).toMatchObject([{ type: 'release', finger }]);
  });

  it('times the press between the two frames, not at the later one', () => {
    const detector = new PinchDetector(PRESS_AT);
    update(detector, pinching(0, 0), 0);
    const [press] = update(detector, pinching(0, 1), 40);
    expect(press?.at).toBeGreaterThan(5);
    expect(press?.at).toBeLessThan(39);
  });

  it('does not flicker while the fingers tremble around the threshold', () => {
    const detector = new PinchDetector(PRESS_AT);
    update(detector, pinching(0, 1), 0);
    const open = pinchDistances(OPEN_HAND, FIXTURE_ASPECT)[0];
    const slightlyOpen = 1 - (PRESS_AT * 1.2) / open;
    expect(update(detector, pinching(0, slightlyOpen), 33)).toEqual([]);
    expect(update(detector, pinching(0, 1), 66)).toEqual([]);
  });

  it('keeps holding through a short dropout and lets go after a long one', () => {
    const detector = new PinchDetector(PRESS_AT);
    update(detector, pinching(1, 1), 0);
    expect(detector.lost(100)).toEqual([]);
    expect(detector.lost(200)).toMatchObject([{ type: 'release', finger: 1 }]);
  });

  it('ignores a finger that is switched off, even when it is the closest', () => {
    const detector = new PinchDetector(PRESS_AT);
    expect(detector.update(pinching(2, 1), FIXTURE_ASPECT, 0, [0, 1])).toEqual([]);
    expect(detector.update(pinching(1, 1), FIXTURE_ASPECT, 33, [0, 1])).toMatchObject([
      { type: 'press', finger: 1 },
    ]);
  });
});
