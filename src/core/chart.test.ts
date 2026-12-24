import { describe, expect, it } from 'vitest';
import { ChartError, parseChart } from './chart.ts';

const timing = { bpm: 120, offset: 0.5 };

describe('parseChart', () => {
  it('spreads rows evenly over a four-beat bar and applies the offset', () => {
    const notes = parseChart('1000\n0100\n0010\n0001\n,\n1000', timing);
    expect(notes.map(({ lane, time }) => [lane, time])).toEqual([
      [0, 0.5],
      [1, 1],
      [2, 1.5],
      [3, 2],
      [0, 2.5],
    ]);
  });

  it('supports a different resolution in every bar', () => {
    const notes = parseChart(
      '1000\n1000\n1000\n1000\n1000\n1000\n1000\n1000\n,\n1000\n1000',
      timing,
    );
    expect(notes[1]?.time).toBeCloseTo(0.75);
    expect(notes[9]?.time).toBeCloseTo(3.5);
  });

  it('joins hold starts and ends, across bars too', () => {
    const [note] = parseChart('0000\n0200\n,\n0300\n0000', timing);
    expect(note).toMatchObject({ lane: 1, time: 1.5, duration: 1 });
  });

  it('ignores comments, blank lines and Windows line endings', () => {
    expect(parseChart('// intro\r\n\r\n1000 // first\r\n0000\r\n', timing)).toHaveLength(1);
  });

  it.each([
    ['100', 1],
    ['0000\n10x0', 2],
    ['0000\n3000', 2],
    ['2000\n1000\n3000', 2],
    ['0000\n2000', 2],
  ])('reports the line of a mistake in %j', (text, line) => {
    expect(() => parseChart(text, timing)).toThrow(ChartError);
    expect(() => parseChart(text, timing)).toThrow(`line ${line}:`);
  });
});
