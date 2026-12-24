import {
  type FingerLanes,
  type HandLayout,
  ONE_HAND_LANES,
  type Side,
  TWO_HAND_PRESETS,
} from '../core/handLayout.ts';
import { createStore } from './persisted.ts';

export const INPUT_MODES = ['oneHand', 'twoHands', 'keyboard'] as const;
export type InputMode = (typeof INPUT_MODES)[number];

export interface Settings {
  inputMode: InputMode;
  /** The hand used when playing with one. */
  mainHand: Side;
  oneHandLanes: FingerLanes;
  twoHandLayout: HandLayout;
  /** Thumb-to-fingertip distance that counts as a pinch, as a fraction of palm length. */
  pinchDistance: number;
  /** Seconds a note takes to travel down the track. */
  approachTime: number;
  volume: number;
  /** Seconds the player's input arrives late, measured by calibration. */
  handsOffset: number;
  keyboardOffset: number;
}

export const DEFAULT_SETTINGS: Settings = {
  inputMode: 'oneHand',
  mainHand: 'right',
  oneHandLanes: ONE_HAND_LANES,
  twoHandLayout: TWO_HAND_PRESETS.split,
  pinchDistance: 0.35,
  approachTime: 1.8,
  volume: 0.8,
  // A typical webcam pipeline. Calibration replaces it with a measured value.
  handsOffset: 0.06,
  keyboardOffset: 0,
};

export const settingsStore = createStore('jepit.settings', DEFAULT_SETTINGS);

// Settings saved before two-hand mode existed have a mode that is no longer in the list.
if (!INPUT_MODES.includes(settingsStore.get().inputMode)) {
  settingsStore.update({ inputMode: DEFAULT_SETTINGS.inputMode });
}

// One hand or two, the camera delay is the same.
const OFFSET_KEY = {
  oneHand: 'handsOffset',
  twoHands: 'handsOffset',
  keyboard: 'keyboardOffset',
} as const;

export function inputOffset(settings: Settings, mode: InputMode): number {
  return settings[OFFSET_KEY[mode]];
}

export function setInputOffset(mode: InputMode, offset: number): void {
  settingsStore.update({ [OFFSET_KEY[mode]]: offset });
}
