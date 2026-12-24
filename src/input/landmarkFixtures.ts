import type { Finger } from '../core/handLayout.ts';
import { FINGERTIP, type HandLandmarks, LANDMARK } from '../vision/landmarks.ts';

// Landmarks the real model returned for 16:9 webcam pictures of a hand.
const points = (pairs: readonly (readonly [number, number])[]): HandLandmarks =>
  pairs.map(([x, y]) => ({ x, y }));

export const FIXTURE_ASPECT = 16 / 9;

export const OPEN_HAND = points([
  [0.6374, 0.6699],
  [0.6046, 0.6268],
  [0.5849, 0.558],
  [0.5744, 0.5005],
  [0.5621, 0.4561],
  [0.6229, 0.4769],
  [0.6177, 0.4008],
  [0.6155, 0.3536],
  [0.616, 0.3137],
  [0.6487, 0.4766],
  [0.6541, 0.3929],
  [0.658, 0.3411],
  [0.6619, 0.2989],
  [0.6713, 0.4943],
  [0.6824, 0.4181],
  [0.689, 0.3714],
  [0.6945, 0.3306],
  [0.6911, 0.5261],
  [0.7105, 0.479],
  [0.7232, 0.447],
  [0.7344, 0.4162],
]);

export const INDEX_PINCH = points([
  [0.3803, 0.7648],
  [0.4345, 0.6838],
  [0.473, 0.5889],
  [0.4999, 0.5109],
  [0.5052, 0.4313],
  [0.4045, 0.4629],
  [0.4279, 0.373],
  [0.4593, 0.3816],
  [0.4836, 0.4114],
  [0.3726, 0.4444],
  [0.3791, 0.3246],
  [0.3972, 0.246],
  [0.4141, 0.1809],
  [0.3423, 0.4582],
  [0.333, 0.3288],
  [0.3335, 0.2393],
  [0.3381, 0.1645],
  [0.3152, 0.4984],
  [0.2976, 0.3977],
  [0.2866, 0.324],
  [0.2804, 0.2584],
]);

/** The open hand with one fingertip moved towards the thumb. 0 is open, 1 is touching. */
export function pinching(finger: Finger, amount: number, shift = 0): HandLandmarks {
  const thumb = OPEN_HAND[LANDMARK.thumbTip] ?? { x: 0, y: 0 };
  return OPEN_HAND.map((point, index) => {
    const moved = index === FINGERTIP[finger] ? amount : 0;
    return {
      x: point.x + (thumb.x - point.x) * moved + shift,
      y: point.y + (thumb.y - point.y) * moved,
    };
  });
}
