const CLICK_SECONDS = 0.05;

/** A steady click track, accented every fourth beat. The first click is at time zero. */
export function createMetronome(
  context: AudioContext,
  beatInterval: number,
  beats: number,
): AudioBuffer {
  const { sampleRate } = context;
  const buffer = context.createBuffer(1, Math.ceil(beats * beatInterval * sampleRate), sampleRate);
  const samples = buffer.getChannelData(0);
  for (let beat = 0; beat < beats; beat++) {
    const start = Math.round(beat * beatInterval * sampleRate);
    const frequency = beat % 4 === 0 ? 1320 : 880;
    for (let i = 0; i < CLICK_SECONDS * sampleRate; i++) {
      const t = i / sampleRate;
      samples[start + i] = Math.sin(2 * Math.PI * frequency * t) * Math.exp(-t / 0.012) * 0.7;
    }
  }
  return buffer;
}
