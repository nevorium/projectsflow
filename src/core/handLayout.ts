import { LANES, type Lane } from './lanes.ts';

/** A finger that can meet the thumb, counted from the index. */
export type Finger = 0 | 1 | 2 | 3;

export const FINGERS = [0, 1, 2, 3] as const satisfies readonly Finger[];
export const FINGER_NAMES: Record<Finger, string> = {
  0: 'Index',
  1: 'Middle',
  2: 'Ring',
  3: 'Pinky',
};

export type Side = 'left' | 'right';

/** The lane each finger hits, index to pinky. Null switches a finger off. */
export type FingerLanes = readonly [Lane | null, Lane | null, Lane | null, Lane | null];

/** What every finger of both hands does. */
export type HandLayout = Readonly<Record<Side, FingerLanes>>;

/** Charts are written for one hand: lane 0 is the index finger, lane 3 the pinky. */
export const ONE_HAND_LANES: FingerLanes = [0, 1, 2, 3];

export type TwoHandPreset = 'split' | 'mirror' | 'parallel';

/** Lanes run left to right on screen, where the player sees their hands as in a mirror. */
export const TWO_HAND_PRESETS: Readonly<Record<TwoHandPreset, HandLayout>> = {
  /** Two lanes per hand, on the fingers that are easiest to reach and to track. */
  split: { left: [1, 0, null, null], right: [2, 3, null, null] },
  /** The hands are mirror images: a finger hits the same lane on either one. */
  mirror: { left: [0, 1, 2, 3], right: [0, 1, 2, 3] },
  /** Each hand covers all lanes in the order its fingers appear on screen. */
  parallel: { left: [3, 2, 1, 0], right: [0, 1, 2, 3] },
};

/** The preset a layout is equal to, or null when the player has customised it. */
export function matchPreset(layout: HandLayout): TwoHandPreset | null {
  const names = Object.keys(TWO_HAND_PRESETS) as TwoHandPreset[];
  return names.find((name) => sameLayout(TWO_HAND_PRESETS[name], layout)) ?? null;
}

export function withFinger(lanes: FingerLanes, finger: Finger, lane: Lane | null): FingerLanes {
  return lanes.with(finger, lane) as unknown as FingerLanes;
}

/** Whether a hand has every finger switched off. */
export function isIdle(lanes: FingerLanes): boolean {
  return lanes.every((lane) => lane === null);
}

/** Lanes that no finger hits, whose notes would always be missed. */
export function unreachableLanes({ left, right }: HandLayout): Lane[] {
  return LANES.filter((lane) => !left.includes(lane) && !right.includes(lane));
}

/** Short names of the fingers that hit a lane, one line per hand, for example `L Middle`. */
export function fingersForLane({ left, right }: HandLayout, lane: Lane): string[] {
  const names = (lanes: FingerLanes) =>
    FINGERS.filter((finger) => lanes[finger] === lane)
      .map((finger) => FINGER_NAMES[finger])
      .join('+');
  const [leftNames, rightNames] = [names(left), names(right)];
  if (leftNames === rightNames) return leftNames ? [leftNames] : [];
  return [leftNames && `L ${leftNames}`, rightNames && `R ${rightNames}`].filter(Boolean);
}

function sameLayout(a: HandLayout, b: HandLayout): boolean {
  return FINGERS.every((f) => a.left[f] === b.left[f] && a.right[f] === b.right[f]);
}
