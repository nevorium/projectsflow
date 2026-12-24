import { describe, expect, it } from 'vitest';
import type { Note } from './chart.ts';
import { HIT_WINDOWS, Judge } from './judge.ts';
import { MAX_SCORE, ScoreKeeper } from './score.ts';

const note = (id: number, lane: Note['lane'], time: number, duration = 0): Note => ({
  id,
  lane,
  time,
  duration,
});

describe('Judge', () => {
  it.each([
    [0, 'perfect'],
    [-HIT_WINDOWS.perfect + 0.001, 'perfect'],
    [HIT_WINDOWS.great - 0.001, 'great'],
    [-HIT_WINDOWS.good + 0.001, 'good'],
  ])('grades a press %f s from the note as %s', (delta, judgement) => {
    const event = new Judge([note(0, 0, 1)]).press(0, 1 + delta);
    expect(event?.judgement).toBe(judgement);
    expect(event?.delta).toBeCloseTo(delta);
  });

  it('ignores presses in another lane or outside the window', () => {
    const judge = new Judge([note(0, 0, 1)]);
    expect(judge.press(1, 1)).toBeNull();
    expect(judge.press(0, 0.7)).toBeNull();
    expect(judge.stateOf(judge.notes[0] as Note)).toBe('pending');
  });

  it('gives a press to the closest note, not the first one', () => {
    const judge = new Judge([note(0, 0, 1), note(1, 0, 1.25)]);
    expect(judge.press(0, 1.17)?.note.id).toBe(1);
  });

  it('misses a note once its window has passed, exactly once', () => {
    const judge = new Judge([note(0, 0, 1)]);
    expect(judge.advance(1 + HIT_WINDOWS.good)).toEqual([]);
    expect(judge.advance(1.2)).toMatchObject([{ judgement: 'miss' }]);
    expect(judge.advance(1.3)).toEqual([]);
    expect(judge.finished).toBe(true);
  });

  it('completes a hold that is kept until the end', () => {
    const judge = new Judge([note(0, 2, 1, 1)]);
    judge.press(2, 1);
    expect(judge.advance(1.9)).toEqual([]);
    expect(judge.advance(2)).toMatchObject([{ part: 'tail', judgement: 'perfect' }]);
  });

  it('forgives letting go slightly early but not halfway', () => {
    const early = new Judge([note(0, 2, 1, 1)]);
    early.press(2, 1);
    expect(early.release(2, 1.9)?.judgement).toBe('perfect');

    const dropped = new Judge([note(0, 2, 1, 1)]);
    dropped.press(2, 1);
    expect(dropped.release(2, 1.5)?.judgement).toBe('miss');
  });

  it('misses both parts of a hold that was never started', () => {
    const events = new Judge([note(0, 0, 1, 1)]).advance(1.5);
    expect(events.map((event) => event.part)).toEqual(['head', 'tail']);
  });
});

describe('ScoreKeeper', () => {
  it('awards the maximum for a perfect run with holds', () => {
    const notes = [note(0, 0, 1), note(1, 1, 2, 1)];
    const judge = new Judge(notes);
    const score = new ScoreKeeper(notes);
    for (const event of [judge.press(0, 1), judge.press(1, 2), ...judge.advance(3)]) {
      if (event) score.apply(event);
    }
    expect(score.result()).toMatchObject({ score: MAX_SCORE, grade: 'S', fullCombo: true });
  });

  it('breaks the combo on a miss but remembers the longest', () => {
    const notes = [note(0, 0, 1), note(1, 0, 2), note(2, 0, 3)];
    const judge = new Judge(notes);
    const score = new ScoreKeeper(notes);
    for (const event of [judge.press(0, 1), judge.press(0, 2), ...judge.advance(4)]) {
      if (event) score.apply(event);
    }
    expect(score.combo).toBe(0);
    expect(score.result()).toMatchObject({ maxCombo: 2, fullCombo: false, meanDelta: null });
  });
});
