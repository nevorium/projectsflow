import type { Grade } from '../core/score.ts';
import type { Difficulty } from '../songs/songSchema.ts';
import { createStore } from './persisted.ts';

export interface BestScore {
  score: number;
  grade: Grade;
}

export const bestScoreStore = createStore<Record<string, BestScore>>('jepit.scores', {});

export const scoreKey = (songId: string, difficulty: Difficulty) => `${songId}/${difficulty}`;

/** Saves the score if it beats the previous one. Returns whether it did. */
export function recordScore(key: string, { score, grade }: BestScore): boolean {
  if (score <= (bestScoreStore.get()[key]?.score ?? 0)) return false;
  bestScoreStore.update({ [key]: { score, grade } });
  return true;
}
