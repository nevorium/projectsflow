/** Lane 0-3, one per finger that can meet the thumb. */
export type Lane = 0 | 1 | 2 | 3;

export const LANES = [0, 1, 2, 3] as const satisfies readonly Lane[];

export interface LaneInfo {
  finger: string;
  /** Flat fill used for tiles, fingertips and score petals. */
  color: string;
  /** `KeyboardEvent.code`, so the physical position is the same on every layout. */
  keyCode: string;
  keyLabel: string;
}

export const LANE_INFO: Record<Lane, LaneInfo> = {
  0: { finger: 'Index', color: '#ffc21a', keyCode: 'KeyD', keyLabel: 'D' },
  1: { finger: 'Middle', color: '#ff6b57', keyCode: 'KeyF', keyLabel: 'F' },
  2: { finger: 'Ring', color: '#3ddc97', keyCode: 'KeyJ', keyLabel: 'J' },
  3: { finger: 'Pinky', color: '#6cc7ff', keyCode: 'KeyK', keyLabel: 'K' },
};

export type MainHand = 'right' | 'left';

/**
 * Left-to-right screen order of the lanes. In a mirrored camera view a raised right hand
 * reads index to pinky; a left hand reads the other way round.
 */
export function laneOrder(hand: MainHand): readonly Lane[] {
  return hand === 'right' ? [0, 1, 2, 3] : [3, 2, 1, 0];
}
