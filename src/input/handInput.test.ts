import { describe, expect, it, vi } from 'vitest';
import {
  type Finger,
  type HandLayout,
  ONE_HAND_LANES,
  type Side,
  TWO_HAND_PRESETS,
} from '../core/handLayout.ts';
import type { HandFrame, TrackedHand } from '../vision/landmarks.ts';
import { HandInput, type PlayingHands } from './handInput.ts';
import { FIXTURE_ASPECT, pinching } from './landmarkFixtures.ts';

const ONE_HAND: HandLayout = { left: ONE_HAND_LANES, right: ONE_HAND_LANES };
const { split, mirror } = TWO_HAND_PRESETS;

/** The camera picture is not mirrored, so the right hand is on the left of it. */
const SHIFT: Record<Side, number> = { left: 0, right: -0.5 };

/** A hand in its usual place, pinching with one finger or open. */
function hand(side: Side, finger: Finger | null, label: Side = side): TrackedHand {
  const landmarks = pinching(finger ?? 0, finger === null ? 0 : 1, SHIFT[side]);
  return { side: label, landmarks };
}

function setup(layout: HandLayout) {
  let send: (frame: HandFrame) => void = () => {};
  const source = {
    subscribe: (listener: (frame: HandFrame) => void) => {
      send = listener;
      return () => {};
    },
  };
  const input = new HandInput(source, { pinchDistance: 0.35, layout });
  let at = 0;
  const frame = (...hands: TrackedHand[]) => {
    at += 33;
    return { at, aspect: FIXTURE_ASPECT, hands };
  };
  return {
    input,
    send: (...hands: TrackedHand[]) => send(frame(...hands)),
    /** Feeds one frame and returns the events as `press 2`. */
    play: (...hands: TrackedHand[]) =>
      input.process(frame(...hands)).map(({ type, lane }) => `${type} ${lane}`),
  };
}

describe('HandInput with one hand', () => {
  it('plays the same lanes with either hand', () => {
    for (const side of ['left', 'right'] as const) {
      const { play } = setup(ONE_HAND);
      play(hand(side, null));
      expect(play(hand(side, 2))).toEqual(['press 2']);
      expect(play(hand(side, null))).toEqual(['release 2']);
    }
  });

  it('tells every listener about the same press', () => {
    const { input, send } = setup(ONE_HAND);
    const [first, second] = [vi.fn(), vi.fn()];
    input.listen(first);
    input.listen(second);
    send(hand('right', 0));
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });
});

describe('HandInput with two hands', () => {
  it('reaches all four lanes with the index and middle fingers when split', () => {
    const { play } = setup(split);
    play(hand('left', null), hand('right', null));
    expect(play(hand('left', 1), hand('right', null))).toEqual(['press 0']);
    expect(play(hand('left', 0), hand('right', null))).toEqual(['release 0', 'press 1']);
    expect(play(hand('left', null), hand('right', 0))).toEqual(['release 1', 'press 2']);
    expect(play(hand('left', null), hand('right', 1))).toEqual(['release 2', 'press 3']);
  });

  it('plays two lanes at once', () => {
    const { play } = setup(split);
    play(hand('left', null), hand('right', null));
    expect(play(hand('left', 1), hand('right', 1)).sort()).toEqual(['press 0', 'press 3']);
  });

  it('ignores fingers that are switched off', () => {
    const { play } = setup(split);
    play(hand('left', null), hand('right', null));
    expect(play(hand('left', 3), hand('right', 2))).toEqual([]);
  });

  it('does not depend on the order the hands are reported in', () => {
    const { play } = setup(split);
    play(hand('left', null), hand('right', null));
    expect(play(hand('right', 0), hand('left', null))).toEqual(['press 2']);
    expect(play(hand('left', null), hand('right', 0))).toEqual([]);
  });

  it('reports each press when the hands take turns on one lane', () => {
    const { play } = setup(mirror);
    play(hand('left', null), hand('right', null));
    expect(play(hand('left', 0), hand('right', null))).toEqual(['press 0']);
    expect(play(hand('left', 0), hand('right', 0))).toEqual(['press 0']);
  });

  it('keeps a lane held until the last hand lets go', () => {
    const { play } = setup(mirror);
    play(hand('left', 0), hand('right', 0));
    expect(play(hand('left', null), hand('right', 0))).toEqual([]);
    expect(play(hand('left', null), hand('right', null))).toEqual(['release 0']);
  });
});

describe('telling the hands apart', () => {
  it('rides out a few wrong labels', () => {
    const { play } = setup(split);
    for (let i = 0; i < 6; i++) play(hand('left', null), hand('right', null));
    play(hand('left', null, 'right'), hand('right', null, 'left'));
    expect(play(hand('left', 0, 'right'), hand('right', null, 'left'))).toEqual(['press 1']);
  });

  it('goes by position when both hands get the same label', () => {
    const { play } = setup(split);
    play(hand('left', null, 'right'), hand('right', null, 'right'));
    expect(play(hand('left', 0, 'right'), hand('right', null, 'right'))).toEqual(['press 1']);
  });

  it('releases the lane that was pressed, even if the side changes while holding', () => {
    const { play } = setup(split);
    expect(play(hand('left', 0))).toEqual(['press 1']);
    for (let i = 0; i < 20; i++) expect(play(hand('left', 0, 'right'))).toEqual([]);
    expect(play(hand('left', null, 'right'))).toEqual(['release 1']);
  });

  it('shows the player which hand is which', () => {
    const { input, send } = setup(split);
    const seen = vi.fn<(hands: PlayingHands) => void>();
    input.watch(seen);
    send(hand('left', 0), hand('right', null));
    expect(seen.mock.lastCall?.[0].hands).toMatchObject([
      { side: 'left', heldLane: 1 },
      { side: 'right', heldLane: null },
    ]);
  });
});
