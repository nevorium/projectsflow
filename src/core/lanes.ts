/** One of the four columns that tiles come down. */
export type Lane = 0 | 1 | 2 | 3;

export const LANES = [0, 1, 2, 3] as const satisfies readonly Lane[];

export interface LaneInfo {
  /** Flat fill used for tiles, the fingertips that hit them, and score petals. */
  color: string;
  /** `KeyboardEvent.code`, so the physical position is the same on every layout. */
  keyCode: string;
  keyLabel: string;
}

export const LANE_INFO: Record<Lane, LaneInfo> = {
  0: { color: '#ffc21a', keyCode: 'KeyD', keyLabel: 'D' },
  1: { color: '#ff6b57', keyCode: 'KeyF', keyLabel: 'F' },
  2: { color: '#3ddc97', keyCode: 'KeyJ', keyLabel: 'J' },
  3: { color: '#6cc7ff', keyCode: 'KeyK', keyLabel: 'K' },
};
