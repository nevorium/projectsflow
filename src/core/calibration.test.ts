import { expect, it } from 'vitest';
import { estimateOffset } from './calibration.ts';

const BEAT = 0.6;
const beats = Array.from({ length: 12 }, (_, i) => (i + 4) * BEAT);

it('measures a constant delay and shrugs off a stray press', () => {
  const presses = beats.map((time, i) => time + 0.08 + (i % 2 ? 0.01 : -0.01));
  presses[3] = (presses[3] ?? 0) + 0.2;
  const estimate = estimateOffset(presses, BEAT);
  expect(estimate?.offset).toBeCloseTo(0.08, 1);
  expect(estimate?.spread).toBeLessThan(0.02);
});

it('measures players who are ahead of the beat', () => {
  expect(
    estimateOffset(
      beats.map((time) => time - 0.05),
      BEAT,
    )?.offset,
  ).toBeCloseTo(-0.05);
});

it('needs enough presses', () => {
  expect(estimateOffset(beats.slice(0, 4), BEAT)).toBeNull();
});
