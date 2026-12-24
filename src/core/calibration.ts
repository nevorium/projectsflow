export interface OffsetEstimate {
  /** Seconds the player's presses land after the beat. */
  offset: number;
  /** Median distance from `offset`. Large values mean the presses were not steady. */
  spread: number;
}

export const MIN_CALIBRATION_PRESSES = 8;

/** Compares press times with a steady beat. Null until there are enough presses. */
export function estimateOffset(
  presses: readonly number[],
  beatInterval: number,
): OffsetEstimate | null {
  if (presses.length < MIN_CALIBRATION_PRESSES) return null;
  const deltas = presses.map((time) => time - Math.round(time / beatInterval) * beatInterval);
  const offset = median(deltas);
  return { offset, spread: median(deltas.map((delta) => Math.abs(delta - offset))) };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const upper = sorted[Math.floor(middle)] ?? 0;
  const lower = sorted[Math.ceil(middle) - 1] ?? upper;
  return (lower + upper) / 2;
}
