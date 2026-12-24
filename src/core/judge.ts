import type { Note } from './chart.ts';
import type { Lane } from './lanes.ts';

export type Judgement = 'perfect' | 'great' | 'good' | 'miss';

/**
 * Seconds either side of a note. Wider than a button-based game: a webcam samples the hand
 * only 30-60 times a second and fingers travel further than keys.
 */
export const HIT_WINDOWS = { perfect: 0.07, great: 0.12, good: 0.18 } as const;

export interface JudgeEvent {
  note: Note;
  /** Holds are judged twice: when they start and when they end. */
  part: 'head' | 'tail';
  judgement: Judgement;
  /** Seconds late (positive) or early (negative). Null for misses and tails. */
  delta: number | null;
}

export type NoteState = 'pending' | 'holding' | 'hit' | 'missed';

/**
 * Turns presses and releases into judgements. Knows nothing about audio, rendering or where the
 * input came from: every method takes song time in seconds.
 */
export class Judge {
  readonly notes: readonly Note[];
  private readonly states: NoteState[];

  constructor(notes: readonly Note[]) {
    this.notes = notes;
    this.states = notes.map(() => 'pending');
  }

  stateOf(note: Note): NoteState {
    return this.states[note.id] ?? 'pending';
  }

  get finished(): boolean {
    return this.states.every((state) => state === 'hit' || state === 'missed');
  }

  /** Hits the closest pending note in the lane. Presses with no note nearby are ignored. */
  press(lane: Lane, time: number): JudgeEvent | null {
    let closest: Note | null = null;
    for (const note of this.notes) {
      if (note.time > time + HIT_WINDOWS.good) break;
      if (note.lane !== lane || this.stateOf(note) !== 'pending') continue;
      const distance = Math.abs(note.time - time);
      if (distance > HIT_WINDOWS.good) continue;
      if (!closest || distance < Math.abs(closest.time - time)) closest = note;
    }
    if (!closest) return null;

    const delta = time - closest.time;
    this.states[closest.id] = closest.duration > 0 ? 'holding' : 'hit';
    return { note: closest, part: 'head', judgement: gradeDelta(delta), delta };
  }

  /** Ends the hold in the lane, if any. Letting go slightly early still counts. */
  release(lane: Lane, time: number): JudgeEvent | null {
    const note = this.notes.find((n) => n.lane === lane && this.stateOf(n) === 'holding');
    if (!note) return null;
    return this.endHold(note, time >= note.time + note.duration - HIT_WINDOWS.good);
  }

  /** Settles everything that can no longer change once `time` has passed. */
  advance(time: number): JudgeEvent[] {
    const events: JudgeEvent[] = [];
    for (const note of this.notes) {
      if (note.time > time) break;
      const state = this.stateOf(note);
      if (state === 'pending' && time > note.time + HIT_WINDOWS.good) {
        this.states[note.id] = 'missed';
        events.push({ note, part: 'head', judgement: 'miss', delta: null });
        if (note.duration > 0) {
          events.push({ note, part: 'tail', judgement: 'miss', delta: null });
        }
      } else if (state === 'holding' && time >= note.time + note.duration) {
        events.push(this.endHold(note, true));
      }
    }
    return events;
  }

  private endHold(note: Note, completed: boolean): JudgeEvent {
    this.states[note.id] = completed ? 'hit' : 'missed';
    return { note, part: 'tail', judgement: completed ? 'perfect' : 'miss', delta: null };
  }
}

function gradeDelta(delta: number): Judgement {
  const distance = Math.abs(delta);
  if (distance <= HIT_WINDOWS.perfect) return 'perfect';
  if (distance <= HIT_WINDOWS.great) return 'great';
  return 'good';
}
