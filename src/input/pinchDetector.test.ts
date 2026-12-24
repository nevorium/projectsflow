import { describe, expect, it, vi } from 'vitest';
import type { Lane } from '../core/lanes.ts';
import { FINGERTIP, type HandFrame, type HandLandmarks, LANDMARK } from '../vision/landmarks.ts';
import { HandInput } from './handInput.ts';
import { FIXTURE_ASPECT, INDEX_PINCH, OPEN_HAND } from './landmarkFixtures.ts';
import { PinchDetector, pinchDistances } from './pinchDetector.ts';

const PRESS_AT = 0.35;

/** The open hand with one fingertip moved towards the thumb. 0 is open, 1 is touching. */
function pinching(lane: Lane, amount: number, shift = 0): HandLandmarks {
  const thumb = OPEN_HAND[LANDMARK.thumbTip] ?? { x: 0, y: 0 };
  return OPEN_HAND.map((point, index) => {
    const moved = index === FINGERTIP[lane] ? amount : 0;
    return {
      x: point.x + (thumb.x - point.x) * moved + shift,
      y: point.y + (thumb.y - point.y) * moved,
    };
  });
}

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

  it.each([0, 1, 2, 3] as const)('reports a press and a release for lane %i', (lane) => {
    const detector = new PinchDetector(PRESS_AT);
    expect(update(detector, pinching(lane, 0), 0)).toEqual([]);
    expect(update(detector, pinching(lane, 1), 33)).toMatchObject([{ type: 'press', lane }]);
    expect(update(detector, pinching(lane, 1), 66)).toEqual([]);
    expect(update(detector, pinching(lane, 0), 99)).toMatchObject([{ type: 'release', lane }]);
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
    expect(detector.lost(200)).toMatchObject([{ type: 'release', lane: 1 }]);
  });
});

describe('HandInput', () => {
  const input = () => new HandInput({ subscribe: () => () => {} }, PRESS_AT);
  const frame = (at: number, ...hands: HandLandmarks[]) => ({ at, aspect: FIXTURE_ASPECT, hands });

  it('lets either hand press, and swapped hand order does not matter', () => {
    const hands = input();
    hands.process(frame(0, pinching(0, 0), pinching(0, 0, -0.5)));
    const events = hands.process(frame(33, pinching(2, 1, -0.5), pinching(0, 1)));
    expect(events.map(({ type, lane }) => [type, lane])).toEqual([
      ['press', 2],
      ['press', 0],
    ]);
    expect(hands.process(frame(66, pinching(0, 1), pinching(2, 1, -0.5)))).toEqual([]);
  });

  it('keeps a lane held until the last hand lets go', () => {
    const hands = input();
    hands.process(frame(0, pinching(0, 1), pinching(0, 1, -0.5)));
    expect(hands.process(frame(33, pinching(0, 0), pinching(0, 1, -0.5)))).toEqual([]);
    expect(hands.process(frame(66, pinching(0, 0), pinching(0, 0, -0.5)))).toMatchObject([
      { type: 'release', lane: 0 },
    ]);
  });

  it('tells every listener about the same press', () => {
    let send: (hands: HandFrame) => void = () => {};
    const hands = new HandInput(
      {
        subscribe: (listener) => {
          send = listener;
          return () => {};
        },
      },
      PRESS_AT,
    );
    const first = vi.fn();
    const second = vi.fn();
    hands.listen(first);
    hands.listen(second);
    send(frame(0, pinching(0, 1)));
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });
});
