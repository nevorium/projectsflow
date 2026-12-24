import type { Note } from './chart.ts';
import type { JudgeEvent, Judgement } from './judge.ts';

export const MAX_SCORE = 1_000_000;

const WEIGHTS: Record<Judgement, number> = { perfect: 1, great: 0.7, good: 0.4, miss: 0 };

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';

const GRADE_FLOORS: readonly (readonly [Grade, number])[] = [
  ['S', 0.95],
  ['A', 0.85],
  ['B', 0.7],
  ['C', 0.5],
];

export interface Result {
  score: number;
  grade: Grade;
  maxCombo: number;
  counts: Record<Judgement, number>;
  fullCombo: boolean;
  /** Average seconds late (positive) or early. Null with too few hits to mean anything. */
  meanDelta: number | null;
}

const MIN_HITS_FOR_MEAN = 10;

export class ScoreKeeper {
  combo = 0;
  private maxCombo = 0;
  private points = 0;
  private readonly total: number;
  private readonly counts: Record<Judgement, number> = { perfect: 0, great: 0, good: 0, miss: 0 };
  private readonly deltas: number[] = [];

  constructor(notes: readonly Note[]) {
    this.total = notes.reduce((sum, note) => sum + (note.duration > 0 ? 2 : 1), 0);
  }

  apply({ judgement, delta }: JudgeEvent): void {
    this.counts[judgement] += 1;
    this.points += WEIGHTS[judgement];
    this.combo = judgement === 'miss' ? 0 : this.combo + 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (delta !== null) this.deltas.push(delta);
  }

  get score(): number {
    return this.total === 0 ? 0 : Math.round((this.points / this.total) * MAX_SCORE);
  }

  result(): Result {
    const { score, maxCombo, deltas } = this;
    return {
      score,
      grade: gradeFor(score / MAX_SCORE),
      maxCombo,
      counts: { ...this.counts },
      fullCombo: maxCombo === this.total,
      meanDelta:
        deltas.length < MIN_HITS_FOR_MEAN
          ? null
          : deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length,
    };
  }
}

export function gradeFor(ratio: number): Grade {
  return GRADE_FLOORS.find(([, floor]) => ratio >= floor)?.[0] ?? 'D';
}
