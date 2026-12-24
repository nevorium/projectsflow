import { type Instrument, SAMPLE_RATE, type Voice } from './mixer.ts';

const TAU = Math.PI * 2;
const DT = 1 / SAMPLE_RATE;

// Seeded, so running the same render command twice gives the same files.
let seed = 1;
function noise(): number {
  seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) | 0;
  return seed / 2_147_483_648;
}

/** Attack and release ramps around a held note, decaying towards `sustain`. */
function envelope(held: number, attack: number, decay: number, sustain: number, release: number) {
  return (t: number) => {
    const body =
      t < attack ? t / attack : sustain + (1 - sustain) * Math.exp(-(t - attack) / decay);
    return t < held ? body : body * Math.max(0, 1 - (t - held) / release) ** 2;
  };
}

/** Rounds off a waveform's jump to keep it from aliasing (PolyBLEP). */
function smoothStep(phase: number, step: number): number {
  if (phase < step) {
    const x = phase / step;
    return x + x - x * x - 1;
  }
  if (phase > 1 - step) {
    const x = (phase - 1) / step;
    return x * x + x + x + 1;
  }
  return 0;
}

function saw(frequency: number, startPhase = 0): Voice {
  const step = frequency * DT;
  let phase = startPhase;
  return () => {
    phase = (phase + step) % 1;
    return 2 * phase - 1 - smoothStep(phase, step);
  };
}

function pulse(frequency: number, width: number): (bend: number) => number {
  let phase = 0;
  return (bend) => {
    const step = frequency * bend * DT;
    phase = (phase + step) % 1;
    const fall = (phase + 1 - width) % 1;
    return (phase < width ? 1 : -1) + smoothStep(phase, step) - smoothStep(fall, step);
  };
}

/** Two-pole state variable filter. */
function filter(resonance: number) {
  let low = 0;
  let band = 0;
  return (input: number, cutoff: number) => {
    const g = Math.tan(Math.PI * Math.min(cutoff * DT, 0.45));
    const k = 1 / resonance;
    const high = (input - low * 1 - band * (g + k)) / (1 + g * (g + k));
    const nextBand = band + g * high;
    const nextLow = low + g * nextBand;
    band = nextBand + g * high;
    low = nextLow + g * nextBand;
    return { low: nextLow, band: nextBand, high };
  };
}

/** Struck metal: partials that are not multiples of each other, high ones dying first. */
function metal(partials: readonly (readonly [ratio: number, level: number, decay: number])[]) {
  return (frequency: number): Voice =>
    (t) => {
      let sum = 0;
      for (const [ratio, level, decay] of partials) {
        sum += Math.sin(TAU * frequency * ratio * t) * level * Math.exp(-t / decay);
      }
      return sum * Math.min(1, t / 0.0015);
    };
}

export const kick: Instrument = {
  release: 0.4,
  voice: () => {
    let phase = 0;
    return (t) => {
      phase += (46 + 130 * Math.exp(-t / 0.028)) * DT;
      return Math.sin(TAU * phase) * Math.exp(-t / 0.13) + noise() * 0.25 * Math.exp(-t / 0.003);
    };
  },
};

export const snare: Instrument = {
  release: 0.25,
  voice: () => {
    const shape = filter(0.8);
    return (t) =>
      shape(noise(), 2600).band * 1.1 * Math.exp(-t / 0.06) +
      Math.sin(TAU * 185 * t) * 0.5 * Math.exp(-t / 0.045);
  },
};

export const clap: Instrument = {
  release: 0.25,
  voice: () => {
    const shape = filter(1.4);
    return (t) => {
      const burst = t < 0.03 ? Math.exp(-(t % 0.01) / 0.004) : Math.exp(-(t - 0.03) / 0.055);
      return shape(noise(), 1500).band * burst * 1.4;
    };
  },
};

const cymbal = (decay: number, release: number): Instrument => ({
  release,
  voice: () => {
    const shape = filter(0.9);
    return (t) => shape(noise(), 8200).high * 0.5 * Math.exp(-t / decay);
  },
});

export const hat = cymbal(0.022, 0.12);
export const openHat = cymbal(0.11, 0.4);

export const bass: Instrument = {
  release: 0.06,
  voice: (frequency, held) => {
    const osc = saw(frequency);
    const shape = filter(1.1);
    const level = envelope(held, 0.004, 0.25, 0.6, 0.06);
    return (t) => {
      const body = shape(osc(t), 220 + 900 * Math.exp(-t / 0.09)).low;
      return (body * 0.7 + Math.sin(TAU * frequency * t) * 0.6) * level(t);
    };
  },
};

export const electricPiano: Instrument = {
  release: 0.35,
  voice: (frequency, held) => {
    const level = envelope(held, 0.003, 0.9, 0.12, 0.35);
    return (t) => {
      const body = Math.sin(TAU * frequency * t) * 1.1 * Math.exp(-t / 0.5);
      const tine = Math.sin(TAU * frequency * 14 * t) * 0.12 * Math.exp(-t / 0.05);
      return Math.sin(TAU * frequency * t + body + tine) * level(t) * 0.6;
    };
  },
};

export const pad: Instrument = {
  release: 0.7,
  voice: (frequency, held) => {
    const oscillators = [saw(frequency * 0.996), saw(frequency, 0.33), saw(frequency * 1.004, 0.7)];
    const shape = filter(0.7);
    const level = envelope(held, 0.25, 2, 0.8, 0.7);
    return (t) => {
      const raw = oscillators.reduce((sum, osc) => sum + osc(t), 0) / 3;
      return shape(raw, 700 + 500 * Math.min(1, t)).low * level(t) * 0.6;
    };
  },
};

export const lead: Instrument = {
  release: 0.12,
  voice: (frequency, held) => {
    const oscillators = [saw(frequency * 0.997), saw(frequency * 1.003, 0.5)];
    const shape = filter(1.2);
    const level = envelope(held, 0.006, 0.35, 0.55, 0.12);
    return (t) => {
      const raw = oscillators.reduce((sum, osc) => sum + osc(t), 0) / 2;
      return shape(raw, 1400 + 3200 * Math.exp(-t / 0.12)).low * level(t) * 0.7;
    };
  },
};

export const chip = (width: number): Instrument => ({
  release: 0.04,
  voice: (frequency, held) => {
    const osc = pulse(frequency, width);
    const level = envelope(held * 0.85, 0.002, 0.18, 0.45, 0.04);
    return (t) => {
      const vibrato = t > 0.18 ? 1 + 0.006 * Math.sin(TAU * 6 * t) : 1;
      return osc(vibrato) * level(t) * 0.4;
    };
  },
});

export const pizzicato: Instrument = {
  release: 0.3,
  voice: (frequency) => {
    // Karplus-Strong plucked string. The averaging filter adds half a sample of delay, and reading
    // between two samples makes up the fraction that keeps high notes in tune.
    const period = SAMPLE_RATE / frequency - 0.5;
    const whole = Math.floor(period);
    const fraction = period - whole;
    const line = Float32Array.from({ length: whole + 1 }, noise);
    let position = 0;
    let previous = 0;
    return () => {
      const oldest = line[position] ?? 0;
      const newer = line[(position + 1) % line.length] ?? 0;
      const current = newer * (1 - fraction) + oldest * fraction;
      line[position] = (current + previous) * 0.5 * 0.995;
      previous = current;
      position = (position + 1) % line.length;
      return current * 0.8;
    };
  },
};

/** Bronze bars, as in a saron: bright strike, clear fundamental. */
export const saron: Instrument = {
  release: 1.4,
  voice: metal([
    [1, 0.6, 0.7],
    [1.006, 0.25, 0.6],
    [2.76, 0.22, 0.14],
    [5.4, 0.12, 0.05],
  ]),
};

/** Small kettle gongs, as in a bonang: shorter and rounder. */
export const bonang: Instrument = {
  release: 0.7,
  voice: metal([
    [1, 0.6, 0.28],
    [1.52, 0.16, 0.16],
    [2.9, 0.12, 0.06],
  ]),
};

export const gong: Instrument = {
  release: 5,
  voice: metal([
    [1, 0.7, 2.2],
    [1.018, 0.4, 2],
    [2.02, 0.25, 1.1],
    [2.73, 0.14, 0.6],
    [4.1, 0.08, 0.25],
  ]),
};
