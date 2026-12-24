import { useEffect, useState } from 'react';
import { getAudioContext } from '../audio/audioContext.ts';
import { createMetronome } from '../audio/metronome.ts';
import { SongPlayer } from '../audio/songPlayer.ts';
import { estimateOffset } from '../core/calibration.ts';
import type { InputSource } from '../input/inputSource.ts';
import { useStore } from '../storage/persisted.ts';
import { type InputMode, inputOffset, setInputOffset, settingsStore } from '../storage/settings.ts';

const BEAT = 0.6;
const LISTEN_BEATS = 4;
const TOTAL_BEATS = 24;
/** Above this the presses were too uneven to trust. */
const MAX_SPREAD = 0.06;

interface CalibrationProps {
  input: InputSource | null;
  mode: InputMode;
  volume: number;
}

/** Measures how late the player's input arrives by having them play along with a click. */
export function Calibration({ input, mode, volume }: CalibrationProps) {
  const settings = useStore(settingsStore);
  const [running, setRunning] = useState(false);
  const [presses, setPresses] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const action = mode === 'keyboard' ? 'Press any lane key' : 'Pinch';

  // biome-ignore lint/correctness/useExhaustiveDependencies: volume is fixed for one run
  useEffect(() => {
    if (!running || !input) return;
    const context = getAudioContext();
    const player = new SongPlayer(context, createMetronome(context, BEAT, TOTAL_BEATS), volume);
    const times: number[] = [];
    player.play(0, 0.5);

    const stopListening = input.listen(({ type, at }) => {
      const time = player.songTimeAt(at);
      if (type !== 'press' || time < (LISTEN_BEATS - 0.5) * BEAT) return;
      times.push(time);
      setPresses(times.length);
    });
    const timer = setInterval(() => {
      player.sync();
      if (player.songTimeAt(performance.now()) < player.duration + input.reportingDelay) return;
      const estimate = estimateOffset(times, BEAT);
      if (!estimate) {
        setMessage('Not enough beats were caught. Try again and keep going until the clicks stop.');
      } else if (estimate.spread > MAX_SPREAD) {
        setMessage('Your timing varied too much to measure. Try again with small, steady pinches.');
      } else {
        setInputOffset(mode, estimate.offset);
        setMessage('Done. Timing is set for this device.');
      }
      setRunning(false);
    }, 50);

    return () => {
      clearInterval(timer);
      stopListening();
      player.dispose();
    };
  }, [running, input, mode]);

  const start = () => {
    getAudioContext();
    setPresses(0);
    setMessage(null);
    setRunning(true);
  };

  return (
    <div className="calibration">
      <h2>Timing</h2>
      <p aria-live="polite">
        {running
          ? `Listen to four clicks, then ${action.toLowerCase()} on every click. Beats caught: ${presses}`
          : (message ??
            `${action} along with a click so the game can cancel out your ${mode === 'keyboard' ? 'keyboard' : 'camera'} and speaker delay.`)}
      </p>
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={!input}
          onClick={running ? () => setRunning(false) : start}
        >
          {running ? 'Stop' : 'Calibrate'}
        </button>
        <span>Current: {Math.round(inputOffset(settings, mode) * 1000)} ms</span>
      </div>
    </div>
  );
}
