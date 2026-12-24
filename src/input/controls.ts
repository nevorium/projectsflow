import { fingersForLane, type HandLayout } from '../core/handLayout.ts';
import { LANE_INFO, LANES, type Lane } from '../core/lanes.ts';
import type { Settings } from '../storage/settings.ts';

/** What the player has to do for each lane under the current settings. */
export interface Controls {
  /** Lanes from left to right on screen. */
  order: readonly Lane[];
  /** Lines of text that say what hits a lane. Empty when nothing does. */
  labels: Readonly<Record<Lane, readonly string[]>>;
}

type LayoutSettings = Pick<Settings, 'inputMode' | 'oneHandLanes' | 'twoHandLayout'>;

export function handLayout({ inputMode, oneHandLanes, twoHandLayout }: LayoutSettings): HandLayout {
  // With one hand it does not matter which one is up, so both get the same lanes.
  return inputMode === 'twoHands' ? twoHandLayout : { left: oneHandLanes, right: oneHandLanes };
}

export function controlsFor(settings: Settings): Controls {
  const { inputMode, mainHand } = settings;
  const layout = handLayout(settings);
  const label = (lane: Lane) =>
    inputMode === 'keyboard' ? [LANE_INFO[lane].keyLabel] : fingersForLane(layout, lane);
  // A raised left hand reads pinky to index on screen, so the lanes are turned around with it.
  const reversed = inputMode === 'oneHand' && mainHand === 'left';
  return {
    order: reversed ? LANES.toReversed() : LANES,
    labels: { 0: label(0), 1: label(1), 2: label(2), 3: label(3) },
  };
}
