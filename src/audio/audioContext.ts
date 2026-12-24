let context: AudioContext | null = null;

/** The shared context. Call from a click or key press the first time, or it stays silent. */
export function getAudioContext(): AudioContext {
  context ??= new AudioContext({ latencyHint: 'interactive' });
  if (context.state !== 'running') void context.resume();
  return context;
}

export async function loadAudio(url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The song could not be loaded (${response.status}).`);
  return getAudioContext().decodeAudioData(await response.arrayBuffer());
}
