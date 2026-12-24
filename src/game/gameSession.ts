import type { SongPlayer } from '../audio/songPlayer.ts';
import type { Note } from '../core/chart.ts';
import { Judge, type JudgeEvent } from '../core/judge.ts';
import type { Lane } from '../core/lanes.ts';
import { ScoreKeeper } from '../core/score.ts';
import type { InputSource, LaneEvent } from '../input/inputSource.ts';

const LEAD_IN = 3;
const RESUME_LEAD_IN = 2;
/** Lets the last chord ring, and gives the player time to pose for the photo. */
const OUTRO = 3;

interface GameSessionOptions {
  player: SongPlayer;
  notes: readonly Note[];
  /** Null plays the chart perfectly by itself, for demos and for previewing charts. */
  input: InputSource | null;
  /** Seconds the input arrives late; subtracted before judging. */
  inputOffset: number;
  onJudge(event: JudgeEvent, score: ScoreKeeper): void;
  onFinish(score: ScoreKeeper): void;
}

/** One play-through: wires the clock, an input source, the judge and the score together. */
export class GameSession {
  readonly judge: Judge;
  readonly heldLanes = new Set<Lane>();
  private readonly score: ScoreKeeper;
  private readonly options: GameSessionOptions;
  private readonly endsAt: number;
  private readonly stopInput: () => void;
  private finished = false;

  constructor(options: GameSessionOptions) {
    const { notes, input } = options;
    this.options = options;
    this.judge = new Judge(notes);
    this.score = new ScoreKeeper(notes);
    this.endsAt = Math.max(0, ...notes.map((note) => note.time + note.duration)) + OUTRO;
    this.stopInput = input?.listen(this.onInput) ?? (() => {});
  }

  start(): void {
    this.options.player.play(0, LEAD_IN);
  }

  pause(): void {
    this.options.player.pause();
  }

  resume(): void {
    this.options.player.resume(RESUME_LEAD_IN);
  }

  /** Call once per animation frame. Returns the song time to draw. */
  tick(now: number): number {
    const { player, input, inputOffset } = this.options;
    if (!player.playing || this.finished) return player.songTimeAt(now);
    player.sync();
    const songTime = player.songTimeAt(now);
    if (input) {
      this.report(this.judge.advance(songTime - inputOffset - input.reportingDelay));
    } else {
      this.playItself(songTime);
    }
    if (songTime >= this.endsAt && this.judge.finished) {
      this.finished = true;
      this.options.onFinish(this.score);
    }
    return songTime;
  }

  /** Seconds until the song is over, once nothing is left to play. Null before that. */
  outroLeft(songTime: number): number | null {
    const left = this.endsAt - songTime;
    // A hold that was missed is judged early, while its tail is still on the track.
    return this.judge.finished && left <= OUTRO ? Math.max(0, left) : null;
  }

  dispose(): void {
    this.stopInput();
    this.options.player.dispose();
  }

  private readonly onInput = ({ type, lane, at }: LaneEvent) => {
    if (type === 'press') this.heldLanes.add(lane);
    else this.heldLanes.delete(lane);
    const { player, inputOffset } = this.options;
    if (!player.playing) return;
    const event = this.judge[type](lane, player.songTimeAt(at) - inputOffset);
    if (event) this.report([event]);
  };

  private playItself(songTime: number): void {
    for (const note of this.judge.notes) {
      if (note.time > songTime) break;
      if (this.judge.stateOf(note) !== 'pending') continue;
      const event = this.judge.press(note.lane, note.time);
      if (event) this.report([event]);
    }
    this.report(this.judge.advance(songTime));
    this.heldLanes.clear();
    for (const note of this.judge.notes) {
      if (this.judge.stateOf(note) === 'holding') this.heldLanes.add(note.lane);
    }
  }

  private report(events: readonly JudgeEvent[]): void {
    for (const event of events) {
      this.score.apply(event);
      this.options.onJudge(event, this.score);
    }
  }
}
