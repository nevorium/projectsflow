import { expect, it, vi } from 'vitest';
import type { SongPlayer } from '../audio/songPlayer.ts';
import type { Note } from '../core/chart.ts';
import { GameSession } from './gameSession.ts';

const NOTES: readonly Note[] = [
  { id: 0, lane: 0, time: 1, duration: 0 },
  { id: 1, lane: 1, time: 2, duration: 2 },
];

/** A session whose song time is whatever is passed to `tick`. */
function setup(input: { reportingDelay: number; listen: () => () => void } | null) {
  const player = { playing: true, sync() {}, songTimeAt: (now: number) => now };
  const onFinish = vi.fn();
  const session = new GameSession({
    player: player as unknown as SongPlayer,
    notes: NOTES,
    input,
    inputOffset: 0,
    onJudge() {},
    onFinish,
  });
  const outroAt = (songTime: number) => session.outroLeft(session.tick(songTime));
  return { outroAt, onFinish };
}

it('counts down from the end of the last note, then finishes once', () => {
  const { outroAt, onFinish } = setup(null);
  expect(outroAt(1)).toBeNull();
  expect(outroAt(3.9)).toBeNull();
  expect(outroAt(4.5)).toBeCloseTo(2.5);
  expect(onFinish).not.toHaveBeenCalled();
  outroAt(7);
  outroAt(7.1);
  expect(onFinish).toHaveBeenCalledOnce();
});

it('waits for the end of a last hold that was missed', () => {
  const { outroAt } = setup({ reportingDelay: 0, listen: () => () => {} });
  expect(outroAt(3)).toBeNull();
  expect(outroAt(4)).toBeCloseTo(3);
});
