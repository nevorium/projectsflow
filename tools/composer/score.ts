export interface ScoreNote {
  /** Beats from the start of the song. */
  beat: number;
  /** Length in beats. */
  length: number;
  midi: number;
}

export interface Score {
  /** Folder name in `songs/`. */
  id: string;
  bpm: number;
  beats: number;
  /** Seconds of silence-to-decay after the last beat. */
  tail: number;
  play(mixer: import('./mixer.ts').Mixer): void;
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** `C4` is 60. Accepts `#` and `b`. */
export function midi(name: string): number {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!match) throw new Error(`Not a note name: ${name}`);
  const [, letter = '', accidental, octave] = match;
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return (SEMITONES[letter] ?? 0) + shift + (Number(octave) + 1) * 12;
}

/**
 * Reads a melody written as `NOTE:beats`, for example `A4:1 C5:.5 -:.5`. `-` is a rest, `|` is
 * ignored so bars can be marked.
 */
export function melody(startBeat: number, text: string, transpose = 0): ScoreNote[] {
  const notes: ScoreNote[] = [];
  let beat = startBeat;
  for (const token of text.split(/[\s|]+/).filter(Boolean)) {
    const [name = '', beats = '1'] = token.split(':');
    const length = Number(beats);
    if (name !== '-') notes.push({ beat, length, midi: midi(name) + transpose });
    beat += length;
  }
  return notes;
}

/** Beat positions from `from` (inclusive) to `to` (exclusive). */
export function every(step: number, from: number, to: number, phase = 0): number[] {
  const beats: number[] = [];
  for (let beat = from + phase; beat < to - 1e-9; beat += step) beats.push(beat);
  return beats;
}
