import type { Note, Timing } from '../core/chart.ts';
import type { Judge, JudgeEvent } from '../core/judge.ts';
import { LANE_INFO, type Lane } from '../core/lanes.ts';
import type { Controls } from '../input/controls.ts';

const COLORS = {
  track: '#14173f',
  trackEdge: '#4a51b5',
  laneLine: '#2a2f6e',
  beatLine: '#262b66',
  barLine: '#3d449a',
  receptor: '#8f96e6',
  ink: '#14173f',
  missed: '#4b4f7a',
};

/** How strongly the track narrows with distance. */
const PERSPECTIVE = 2.6;
/** Share of the track beyond the hit line, in approach times. */
const RUN_OUT = 0.07;
/** Half the length of a tile along the track, in approach times. */
const TILE_HALF_LENGTH = 0.019;
const LANE_PADDING = 0.06;
const BURST_MS = 320;
const FONT = '"Plus Jakarta Sans Variable", sans-serif';

interface HighwayOptions {
  timing: Timing;
  controls: Controls;
  approachTime: number;
}

export interface HighwayState {
  now: number;
  songTime: number;
  judge: Judge;
  heldLanes: ReadonlySet<Lane>;
}

interface Burst {
  lane: Lane;
  startedAt: number;
  strength: number;
}

/**
 * Draws the track. Positions use two coordinates: `u` across (0 left edge to 1 right edge) and
 * `depth` along (0 at the hit line, 1 where notes appear, negative once past).
 */
export class HighwayRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly options: HighwayOptions;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private bursts: Burst[] = [];
  private width = 0;
  private height = 0;

  constructor(canvas: HTMLCanvasElement, options: HighwayOptions) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser cannot draw the game.');
    this.canvas = canvas;
    this.context = context;
    this.options = options;
  }

  onJudge({ note, judgement }: JudgeEvent): void {
    if (judgement === 'miss' || this.calm) return;
    const strength = { perfect: 1, great: 0.8, good: 0.6 }[judgement];
    this.bursts.push({ lane: note.lane, startedAt: performance.now(), strength });
  }

  draw(state: HighwayState): void {
    this.fitToElement();
    this.context.clearRect(0, 0, this.width, this.height);
    this.drawTrack(state.songTime);
    this.drawReceptors(state.heldLanes);
    this.drawNotes(state);
    this.drawBursts(state.now);
    this.drawLabels();
  }

  private fitToElement(): void {
    const ratio = Math.min(window.devicePixelRatio, 2);
    const { clientWidth, clientHeight } = this.canvas;
    if (this.width !== clientWidth || this.height !== clientHeight) {
      this.width = clientWidth;
      this.height = clientHeight;
      this.canvas.width = Math.round(clientWidth * ratio);
      this.canvas.height = Math.round(clientHeight * ratio);
    }
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private project(u: number, depth: number): [x: number, y: number] {
    const scale = 1 / (1 + depth * PERSPECTIVE);
    const hitY = this.height * 0.72;
    const vanishY = this.height * -0.05;
    const halfWidth = Math.min(this.width * 0.4, this.height * 0.52);
    return [this.width / 2 + (u * 2 - 1) * halfWidth * scale, vanishY + (hitY - vanishY) * scale];
  }

  private quad(u0: number, u1: number, near: number, far: number): void {
    const { context } = this;
    context.beginPath();
    context.moveTo(...this.project(u0, near));
    context.lineTo(...this.project(u1, near));
    context.lineTo(...this.project(u1, far));
    context.lineTo(...this.project(u0, far));
    context.closePath();
  }

  private line(u0: number, depth0: number, u1: number, depth1: number): void {
    this.context.beginPath();
    this.context.moveTo(...this.project(u0, depth0));
    this.context.lineTo(...this.project(u1, depth1));
    this.context.stroke();
  }

  /** Left and right edge of a lane, inset by `padding` lane widths. */
  private laneEdges(lane: Lane, padding = 0): [number, number] {
    const laneOrder = this.options.controls.order;
    const column = laneOrder.indexOf(lane);
    return [(column + padding) / laneOrder.length, (column + 1 - padding) / laneOrder.length];
  }

  private drawTrack(songTime: number): void {
    const { context } = this;
    const { timing, approachTime, controls } = this.options;
    this.quad(0, 1, -RUN_OUT, 1);
    context.fillStyle = COLORS.track;
    context.fill();

    const beat = 60 / timing.bpm;
    const first = Math.ceil((songTime - RUN_OUT * approachTime - timing.offset) / beat);
    const last = Math.floor((songTime + approachTime - timing.offset) / beat);
    for (let index = first; index <= last; index++) {
      const depth = (timing.offset + index * beat - songTime) / approachTime;
      context.strokeStyle = index % 4 === 0 ? COLORS.barLine : COLORS.beatLine;
      context.lineWidth = index % 4 === 0 ? 2 : 1;
      this.line(0, depth, 1, depth);
    }

    context.lineWidth = 1;
    context.strokeStyle = COLORS.laneLine;
    for (let column = 1; column < controls.order.length; column++) {
      const u = column / controls.order.length;
      this.line(u, -RUN_OUT, u, 1);
    }
    context.lineWidth = 3;
    context.strokeStyle = COLORS.trackEdge;
    this.line(0, -RUN_OUT, 0, 1);
    this.line(1, -RUN_OUT, 1, 1);
  }

  private drawReceptors(heldLanes: ReadonlySet<Lane>): void {
    const { context } = this;
    for (const lane of this.options.controls.order) {
      const { color } = LANE_INFO[lane];
      const held = heldLanes.has(lane);
      if (held) {
        this.quad(...this.laneEdges(lane), -RUN_OUT, 1);
        context.globalAlpha = 0.14;
        context.fillStyle = color;
        context.fill();
        context.globalAlpha = 1;
      }
      this.quad(...this.laneEdges(lane, LANE_PADDING), -TILE_HALF_LENGTH, TILE_HALF_LENGTH);
      context.lineWidth = held ? 5 : 2.5;
      context.strokeStyle = held ? color : COLORS.receptor;
      context.stroke();
    }
  }

  private drawLabels(): void {
    const { context } = this;
    const size = Math.max(12, Math.min(18, this.width * 0.03));
    context.textAlign = 'center';
    context.textBaseline = 'top';
    context.font = `700 ${size}px ${FONT}`;
    for (const lane of this.options.controls.order) {
      const [left, right] = this.laneEdges(lane);
      const [x, y] = this.project((left + right) / 2, -RUN_OUT);
      const maxWidth = this.project(right, -RUN_OUT)[0] - this.project(left, -RUN_OUT)[0] - 8;
      context.fillStyle = LANE_INFO[lane].color;
      this.options.controls.labels[lane].forEach((line, index) => {
        context.fillText(line, x, y + 10 + index * (size + 4), maxWidth);
      });
    }
  }

  private drawNotes({ songTime, judge }: HighwayState): void {
    const { approachTime } = this.options;
    // Far to near, so closer tiles overlap the ones behind them.
    for (const note of judge.notes.toReversed()) {
      const start = (note.time - songTime) / approachTime;
      const end = start + note.duration / approachTime;
      if (start > 1 || end < -RUN_OUT) continue;
      const state = judge.stateOf(note);
      if (state === 'hit') continue;
      const color = state === 'missed' ? COLORS.missed : LANE_INFO[note.lane].color;
      const near = Math.max(state === 'holding' ? 0 : -RUN_OUT, start);
      if (note.duration > 0) this.drawHoldBody(note.lane, near, Math.min(1, end), color);
      if (near - TILE_HALF_LENGTH > -RUN_OUT) this.drawTile(note, near, color);
    }
  }

  private drawHoldBody(lane: Lane, near: number, far: number, color: string): void {
    if (far <= near) return;
    this.quad(...this.laneEdges(lane, 0.22), near, far);
    this.context.globalAlpha = 0.55;
    this.context.fillStyle = color;
    this.context.fill();
    this.context.globalAlpha = 1;
  }

  private drawTile({ lane }: Note, depth: number, color: string): void {
    const { context } = this;
    const edges = this.laneEdges(lane, LANE_PADDING);
    this.quad(...edges, depth - TILE_HALF_LENGTH, depth + TILE_HALF_LENGTH);
    context.fillStyle = color;
    context.fill();
    context.lineJoin = 'round';
    context.lineWidth = 4;
    context.strokeStyle = color;
    context.stroke();

    // Lane 1 has one pip, lane 2 has two and so on, so lanes do not rely on colour alone.
    const pips = lane + 1;
    const centre = (edges[0] + edges[1]) / 2;
    const [left] = this.project(edges[0], depth);
    const [right] = this.project(edges[1], depth);
    const radius = (right - left) * 0.045;
    context.fillStyle = COLORS.ink;
    for (let pip = 0; pip < pips; pip++) {
      const [x, y] = this.project(centre, depth);
      context.beginPath();
      context.arc(x + (pip - (pips - 1) / 2) * radius * 3.2, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** Four petals open from the receptor: the kawung batik motif from the logo. */
  private drawBursts(now: number): void {
    const { context } = this;
    this.bursts = this.bursts.filter(({ startedAt }) => now - startedAt < BURST_MS);
    for (const { lane, startedAt, strength } of this.bursts) {
      const progress = Math.max(0, (now - startedAt) / BURST_MS);
      const [left, right] = this.laneEdges(lane);
      const [x, y] = this.project((left + right) / 2, 0);
      const laneWidth = this.project(right, 0)[0] - this.project(left, 0)[0];
      const reach = laneWidth * 0.62 * strength * (1 - (1 - progress) ** 3);
      context.save();
      context.translate(x, y);
      context.rotate(Math.PI / 4);
      context.globalAlpha = 1 - progress ** 2;
      context.fillStyle = LANE_INFO[lane].color;
      for (let petal = 0; petal < 4; petal++) {
        context.rotate(Math.PI / 2);
        context.beginPath();
        context.moveTo(reach * 0.2, 0);
        context.quadraticCurveTo(reach * 0.6, reach * 0.42, reach, 0);
        context.quadraticCurveTo(reach * 0.6, reach * -0.42, reach * 0.2, 0);
        context.fill();
      }
      context.restore();
    }
  }
}
