import { describe, expect, it } from 'vitest';
import {
  fingersForLane,
  matchPreset,
  TWO_HAND_PRESETS,
  type TwoHandPreset,
  unreachableLanes,
  withFinger,
} from './handLayout.ts';
import { LANES } from './lanes.ts';

const { split, mirror } = TWO_HAND_PRESETS;
const names = Object.keys(TWO_HAND_PRESETS) as TwoHandPreset[];

describe('two-hand presets', () => {
  it.each(names)('%s reaches every lane', (name) => {
    expect(unreachableLanes(TWO_HAND_PRESETS[name])).toEqual([]);
    expect(matchPreset(TWO_HAND_PRESETS[name])).toBe(name);
  });
});

it('changes one finger without touching the preset', () => {
  const custom = { ...split, left: withFinger(split.left, 1, null) };
  expect(custom.left).toEqual([1, null, null, null]);
  expect(split.left).toEqual([1, 0, null, null]);
  expect(matchPreset(custom)).toBeNull();
  expect(unreachableLanes(custom)).toEqual([0]);
});

it('names the fingers for a lane, and the hand only where it matters', () => {
  expect(LANES.map((lane) => fingersForLane(split, lane))).toEqual([
    ['L Middle'],
    ['L Index'],
    ['R Index'],
    ['R Middle'],
  ]);
  expect(fingersForLane(mirror, 0)).toEqual(['Index']);
  expect(fingersForLane({ left: [0, 0, 1, 2], right: [3, 2, 1, 0] }, 0)).toEqual([
    'L Index+Middle',
    'R Pinky',
  ]);
});
