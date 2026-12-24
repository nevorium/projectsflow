import type { ScoreNote } from './score.ts';

export const SAMPLE_RATE = 44_100;

/** Produces the sample at `t` seconds into a sound. `held` is the written length in seconds. */
export type Voice = (t: number) => number;

export interface Instrument {
  /** Seconds the sound rings on after its written length. */
  release: number;
  voice(frequency: number, held: number): Voice;
}

export interface PlayOptions {
  gain?: number;
  /** -1 left to 1 right. */
  pan?: number;
}

export class Bus {
  readonly left: Float32Array;
  readonly right: Float32Array;

  constructor(length: number) {
    this.left = new Float32Array(length);
    this.right = new Float32Array(length);
  }

  /** Feedback echo that bounces between the two channels. */
  echo(seconds: number, feedback: number, wet: number): this {
    const delay = Math.round(seconds * SAMPLE_RATE);
    const { left, right } = this;
    const echoL = new Float32Array(left.length);
    const echoR = new Float32Array(left.length);
    for (let i = delay; i < left.length; i++) {
      const j = i - delay;
      echoL[i] = (right[j] ?? 0) + (echoR[j] ?? 0) * feedback;
      echoR[i] = (left[j] ?? 0) + (echoL[j] ?? 0) * feedback;
    }
    return this.blend(echoL, echoR, wet);
  }

  /** Schroeder reverb: parallel damped combs into series all-passes. */
  reverb(decay: number, wet: number): this {
    const mono = this.left.map((sample, i) => (sample + (this.right[i] ?? 0)) * 0.5);
    return this.blend(roomTail(mono, decay, 0), roomTail(mono, decay, 23), wet);
  }

  /** Pumps the level down at each given time, as a kick-triggered compressor would. */
  duck(times: readonly number[], depth: number, recovery: number): this {
    for (const time of times) {
      const start = Math.round(time * SAMPLE_RATE);
      const length = Math.round(recovery * SAMPLE_RATE);
      for (let i = 0; i < length && start + i < this.left.length; i++) {
        const level = 1 - depth * (1 - i / length) ** 2;
        this.left[start + i] = (this.left[start + i] ?? 0) * level;
        this.right[start + i] = (this.right[start + i] ?? 0) * level;
      }
    }
    return this;
  }

  private blend(left: Float32Array, right: Float32Array, wet: number): this {
    for (let i = 0; i < this.left.length; i++) {
      this.left[i] = (this.left[i] ?? 0) + (left[i] ?? 0) * wet;
      this.right[i] = (this.right[i] ?? 0) + (right[i] ?? 0) * wet;
    }
    return this;
  }
}

function roomTail(input: Float32Array, decay: number, spread: number): Float32Array {
  const out = new Float32Array(input.length);
  for (const size of [1557, 1617, 1491, 1422, 1277, 1356]) {
    const line = new Float32Array(size + spread);
    const feedback = 10 ** ((-3 * line.length) / SAMPLE_RATE / decay);
    let damped = 0;
    for (let i = 0, p = 0; i < input.length; i++, p = (p + 1) % line.length) {
      const delayed = line[p] ?? 0;
      damped += (delayed - damped) * 0.6;
      line[p] = (input[i] ?? 0) + damped * feedback;
      out[i] = (out[i] ?? 0) + delayed / 6;
    }
  }
  for (const size of [225, 556, 441]) {
    const line = new Float32Array(size + spread);
    for (let i = 0, p = 0; i < out.length; i++, p = (p + 1) % line.length) {
      const delayed = line[p] ?? 0;
      const sample = out[i] ?? 0;
      line[p] = sample + delayed * 0.5;
      out[i] = delayed - sample * 0.5;
    }
  }
  return out;
}

export class Mixer {
  readonly secondsPerBeat: number;
  private readonly length: number;
  private readonly buses: Bus[] = [];

  constructor(bpm: number, beats: number, tail: number) {
    this.secondsPerBeat = 60 / bpm;
    this.length = Math.ceil((beats * this.secondsPerBeat + tail) * SAMPLE_RATE);
  }

  bus(): Bus {
    const bus = new Bus(this.length);
    this.buses.push(bus);
    return bus;
  }

  seconds(beats: readonly number[]): number[] {
    return beats.map((beat) => beat * this.secondsPerBeat);
  }

  play(bus: Bus, instrument: Instrument, notes: readonly ScoreNote[], options?: PlayOptions): void {
    for (const note of notes) {
      const held = note.length * this.secondsPerBeat;
      const voice = instrument.voice(440 * 2 ** ((note.midi - 69) / 12), held);
      this.write(bus, voice, note.beat, held + instrument.release, options);
    }
  }

  hit(bus: Bus, instrument: Instrument, beats: readonly number[], options?: PlayOptions): void {
    for (const beat of beats) {
      this.write(bus, instrument.voice(0, 0), beat, instrument.release, options);
    }
  }

  private write(
    bus: Bus,
    voice: Voice,
    beat: number,
    seconds: number,
    { gain = 1, pan = 0 }: PlayOptions = {},
  ): void {
    const start = Math.round(beat * this.secondsPerBeat * SAMPLE_RATE);
    const count = Math.min(Math.ceil(seconds * SAMPLE_RATE), this.length - start);
    const angle = ((pan + 1) * Math.PI) / 4;
    const left = Math.cos(angle) * gain;
    const right = Math.sin(angle) * gain;
    for (let i = 0; i < count; i++) {
      // Fade the last few milliseconds so no sound ends in a click.
      const sample = voice(i / SAMPLE_RATE) * Math.min(1, (count - i) / 200);
      bus.left[start + i] = (bus.left[start + i] ?? 0) + sample * left;
      bus.right[start + i] = (bus.right[start + i] ?? 0) + sample * right;
    }
  }

  /** Sums the buses, normalises and softly limits. Returns interleaved 16-bit stereo. */
  master(): Int16Array {
    const mix = new Bus(this.length);
    for (const bus of this.buses) {
      for (let i = 0; i < this.length; i++) {
        mix.left[i] = (mix.left[i] ?? 0) + (bus.left[i] ?? 0);
        mix.right[i] = (mix.right[i] ?? 0) + (bus.right[i] ?? 0);
      }
    }
    let energy = 0;
    for (let i = 0; i < this.length; i++) {
      energy += ((mix.left[i] ?? 0) ** 2 + (mix.right[i] ?? 0) ** 2) / 2;
    }
    const drive = 0.2 / Math.sqrt(energy / this.length);
    const limit = (sample: number) => Math.round(Math.tanh(sample * drive) * 0.93 * 32_767);
    const pcm = new Int16Array(this.length * 2);
    for (let i = 0; i < this.length; i++) {
      pcm[i * 2] = limit(mix.left[i] ?? 0);
      pcm[i * 2 + 1] = limit(mix.right[i] ?? 0);
    }
    return pcm;
  }
}
