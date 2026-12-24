import type { Finger, Side } from '../core/handLayout.ts';

/** Normalised to the image: 0-1 on both axes, origin top left, not mirrored. */
export interface Point {
  x: number;
  y: number;
}

/** The 21 MediaPipe hand landmarks. */
export type HandLandmarks = readonly Point[];

export interface TrackedHand {
  /** The model's guess of whose hand it is. Usually right, but it can flicker. */
  side: Side;
  landmarks: HandLandmarks;
}

export interface HandFrame {
  /** When the camera captured the frame, on the `performance.now()` timeline (ms). */
  at: number;
  /** Image width / height, needed to measure real distances from normalised points. */
  aspect: number;
  hands: readonly TrackedHand[];
}

export const LANDMARK = {
  wrist: 0,
  thumbTip: 4,
  indexKnuckle: 5,
  middleKnuckle: 9,
  pinkyKnuckle: 17,
} as const;

export const FINGERTIP: Record<Finger, number> = { 0: 8, 1: 12, 2: 16, 3: 20 };

// biome-ignore format: one finger per line
export const HAND_BONES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];
