import type { MainHand } from '../core/lanes.ts';
import { createStore } from './persisted.ts';

export type InputMode = 'hands' | 'keyboard';

export interface Settings {
  inputMode: InputMode;
  mainHand: MainHand;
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
  inputMode: 'hands',
  mainHand: 'right',
  pinchDistance: 0.35,
  approachTime: 1.8,
  volume: 0.8,
  // A typical webcam pipeline. Calibration replaces it with a measured value.
  handsOffset: 0.06,
  keyboardOffset: 0,
};

export const settingsStore = createStore('jepit.settings', DEFAULT_SETTINGS);

const OFFSET_KEY = { hands: 'handsOffset', keyboard: 'keyboardOffset' } as const;

export function inputOffset(settings: Settings, mode: InputMode): number {
  return settings[OFFSET_KEY[mode]];
}

export function setInputOffset(mode: InputMode, offset: number): void {
  settingsStore.update({ [OFFSET_KEY[mode]]: offset });
}
