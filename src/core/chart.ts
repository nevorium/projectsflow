import { LANES, type Lane } from './lanes.ts';

export interface Note {
  id: number;
  lane: Lane;
  /** Seconds from the start of the audio file. */
  time: number;
  /** Seconds the pinch must be held. 0 for a tap. */
  duration: number;
}

export interface Timing {
  bpm: number;
  /** Seconds from the start of the audio file to the first beat of bar 1. */
  offset: number;
}

export class ChartError extends Error {
  readonly line: number;

  constructor(message: string, line: number) {
    super(`line ${line}: ${message}`);
    this.name = 'ChartError';
    this.line = line;
  }
}

const BEATS_PER_BAR = 4;

/**
 * Parses the `.chart` text format, which is the note grid of a StepMania file:
 *
 *   - four characters per row, one per lane (index, middle, ring, pinky)
 *   - `0` empty, `1` tap, `2` hold start, `3` hold end
 *   - `,` on its own line ends a bar; rows are spread evenly over the bar's four beats
 *   - `//` starts a comment
 *
 * See docs/ADDING_SONGS.md.
 */
export function parseChart(text: string, { bpm, offset }: Timing): Note[] {
  const secondsPerBar = (BEATS_PER_BAR * 60) / bpm;
  const notes: Omit<Note, 'id'>[] = [];
  const openHolds = new Map<Lane, { time: number; line: number }>();

  splitBars(text).forEach((rows, barIndex) => {
    rows.forEach(({ cells, line }, rowIndex) => {
      const time = offset + (barIndex + rowIndex / rows.length) * secondsPerBar;
      for (const lane of LANES) {
        const cell = cells[lane];
        const hold = openHolds.get(lane);
        if (hold && cell !== '0' && cell !== '3') {
          throw new ChartError(`lane ${lane + 1} is still held from line ${hold.line}`, line);
        }
        if (cell === '1') {
          notes.push({ lane, time, duration: 0 });
        } else if (cell === '2') {
          openHolds.set(lane, { time, line });
        } else if (cell === '3') {
          if (!hold) throw new ChartError(`lane ${lane + 1} ends a hold that never started`, line);
          notes.push({ lane, time: hold.time, duration: time - hold.time });
          openHolds.delete(lane);
        }
      }
    });
  });

  for (const [lane, { line }] of openHolds) {
    throw new ChartError(`hold in lane ${lane + 1} never ends`, line);
  }

  return notes
    .sort((a, b) => a.time - b.time || a.lane - b.lane)
    .map((note, id) => ({ id, ...note }));
}

interface Row {
  cells: string;
  line: number;
}

function splitBars(text: string): Row[][] {
  const bars: Row[][] = [[]];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const content = raw.replace(/\/\/.*$/, '').trim();
    if (content === '') return;
    if (content === ',') {
      bars.push([]);
      return;
    }
    if (!/^[0-3]{4}$/.test(content)) {
      throw new ChartError(`expected four characters from 0-3, got "${content}"`, line);
    }
    bars.at(-1)?.push({ cells: content, line });
  });
  return bars;
}
