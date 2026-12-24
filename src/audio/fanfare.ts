import type { Grade } from '../core/score.ts';

/** Semitones above C5. A better grade climbs further. */
const CLIMB = [0, 4, 7, 12, 16, 19];
const STEPS: Record<Grade, number> = { S: 6, A: 5, B: 4, C: 3, D: 2 };
const STEP_SECONDS = 0.11;
const RING_SECONDS = 1.4;

/** Plays a short rising melody that ends on a chord. Returns a function that silences it. */
export function playFanfare(context: AudioContext, grade: Grade, volume: number): () => void {
  const output = new GainNode(context, { gain: volume * 0.22 });
  output.connect(context.destination);

  const play = (semitones: number, at: number, seconds: number) => {
    const frequency = 523.25 * 2 ** (semitones / 12);
    const tone = new OscillatorNode(context, { type: 'triangle', frequency });
    const envelope = new GainNode(context, { gain: 0 });
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(1, at + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    tone.connect(envelope).connect(output);
    tone.start(at);
    tone.stop(at + seconds);
  };

  const start = context.currentTime + 0.05;
  const climb = CLIMB.slice(0, STEPS[grade]);
  climb.forEach((semitones, step) => {
    play(semitones, start + step * STEP_SECONDS, 0.3);
  });
  const end = start + climb.length * STEP_SECONDS;
  for (const semitones of climb.slice(-3)) play(semitones, end, RING_SECONDS);

  return () => output.disconnect();
}
