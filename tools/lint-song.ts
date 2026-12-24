import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { type Note, parseChart } from '../src/core/chart.ts';
import { type HandLayout, TWO_HAND_PRESETS } from '../src/core/handLayout.ts';
import type { Lane } from '../src/core/lanes.ts';
import { songSchema } from '../src/songs/songSchema.ts';

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
/** Faster than this and a webcam cannot tell two pinches of the same finger apart. */
const MIN_SAME_LANE_GAP = 0.2;
const MAX_SIMULTANEOUS = 2;

/** Returns every problem in a song folder, or an empty list when it is ready to ship. */
export function lintSong(folder: string): string[] {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(join(folder, 'song.json'), 'utf8'));
  } catch (error) {
    return [`song.json: ${(error as Error).message}`];
  }

  const parsed = songSchema.safeParse(json);
  if (!parsed.success) {
    return parsed.error.issues.map(
      ({ path, message }) => `song.json: ${path.join('.')} ${message}`,
    );
  }

  const problems: string[] = [];
  const song = parsed.data;
  const audio = join(folder, song.audio);
  if (!existsSync(audio)) problems.push(`${song.audio}: file not found`);
  else if (statSync(audio).size > MAX_AUDIO_BYTES) problems.push(`${song.audio}: larger than 8 MB`);

  if (song.license.startsWith('CC-BY') && !/^https:\/\//.test(song.source)) {
    problems.push('song.json: source must be a https link for a CC BY song');
  }

  for (const chart of song.charts) {
    try {
      const notes = parseChart(readFileSync(join(folder, chart.file), 'utf8'), song);
      problems.push(...lintNotes(notes).map((problem) => `${chart.file}: ${problem}`));
    } catch (error) {
      problems.push(`${chart.file}: ${(error as Error).message}`);
    }
  }
  return problems;
}

export function lintNotes(notes: readonly Note[]): string[] {
  if (notes.length === 0) return ['has no notes'];
  const problems: string[] = [];
  const at = (note: Note) => `at ${note.time.toFixed(2)} s, lane ${note.lane + 1}`;

  notes.forEach((note, index) => {
    const nextInLane = notes.slice(index + 1).find((other) => other.lane === note.lane);
    if (nextInLane && nextInLane.time - (note.time + note.duration) < MIN_SAME_LANE_GAP) {
      problems.push(`next note comes too soon after the one ${at(note)}`);
    }
    const sounding = notes.filter(
      (other) => other.time <= note.time && other.time + other.duration >= note.time,
    );
    if (sounding.length > MAX_SIMULTANEOUS) {
      problems.push(`more than two fingers needed ${at(note)}`);
    }
    const partner = sounding.find((other) => other !== note);
    if (partner && !canPlayTogether(TWO_HAND_PRESETS.split, note.lane, partner.lane)) {
      problems.push(
        `needs one hand to pinch lanes ${partner.lane + 1} and ${note.lane + 1} ${at(note)}`,
      );
    }
  });
  return problems;
}

/** A hand pinches one finger at a time, so two notes at once need a hand each. */
function canPlayTogether({ left, right }: HandLayout, a: Lane, b: Lane): boolean {
  return (left.includes(a) && right.includes(b)) || (left.includes(b) && right.includes(a));
}
