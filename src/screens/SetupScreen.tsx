import { useEffect, useMemo, useState } from 'react';
import { HandView } from '../components/HandView.tsx';
import { Segmented } from '../components/Segmented.tsx';
import { useHandCamera } from '../components/useHandCamera.ts';
import { LANE_INFO, type Lane, laneOrder } from '../core/lanes.ts';
import { HandInput } from '../input/handInput.ts';
import type { InputSource } from '../input/inputSource.ts';
import { KeyboardInput } from '../input/keyboardInput.ts';
import { useStore } from '../storage/persisted.ts';
import { settingsStore } from '../storage/settings.ts';
import { Calibration } from './Calibration.tsx';

export function SetupScreen({ onDone }: { onDone(): void }) {
  const settings = useStore(settingsStore);
  const { inputMode, mainHand, pinchDistance, approachTime, volume } = settings;
  const usesHands = inputMode === 'hands';
  const { camera, videoRef, retry } = useHandCamera(usesHands);
  const tracker = camera.status === 'ready' ? camera.tracker : null;

  const input = useMemo<InputSource | null>(() => {
    if (!usesHands) return new KeyboardInput();
    return tracker && new HandInput(tracker, pinchDistance);
  }, [usesHands, tracker, pinchDistance]);

  return (
    <main className="setup">
      <header>
        <h1>Setup</h1>
        <button type="button" className="button primary" onClick={onDone}>
          Done
        </button>
      </header>

      <section>
        <Segmented
          label="Play with"
          value={inputMode}
          options={[
            { value: 'hands', label: 'Hands' },
            { value: 'keyboard', label: 'Keyboard' },
          ]}
          onChange={(mode) => settingsStore.update({ inputMode: mode })}
        />
        <Segmented
          label="Main hand"
          value={mainHand}
          options={[
            { value: 'right', label: 'Right' },
            { value: 'left', label: 'Left' },
          ]}
          onChange={(hand) => settingsStore.update({ mainHand: hand })}
        />
        {usesHands && (
          <Slider
            label="Pinch distance"
            hint="Raise it if pinches are missed. Lower it if they fire by themselves."
            value={pinchDistance}
            min={0.2}
            max={0.55}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}% of palm`}
            onChange={(value) => settingsStore.update({ pinchDistance: value })}
          />
        )}
        <Slider
          label="Note travel time"
          hint="Shorter means faster notes."
          value={approachTime}
          min={0.8}
          max={3}
          step={0.1}
          format={(value) => `${value.toFixed(1)} s`}
          onChange={(value) => settingsStore.update({ approachTime: value })}
        />
        <Slider
          label="Volume"
          value={volume}
          min={0}
          max={1}
          step={0.05}
          format={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) => settingsStore.update({ volume: value })}
        />
      </section>

      <section>
        <h2>{usesHands ? 'Try your pinches' : 'Try your keys'}</h2>
        {usesHands && (
          <HandView
            camera={camera}
            videoRef={videoRef}
            pinchDistance={pinchDistance}
            onRetry={retry}
          />
        )}
        <LaneTester input={input} order={laneOrder(mainHand)} showKeys={!usesHands} />
        <Calibration input={input} mode={inputMode} volume={volume} />
        {usesHands && (
          <p className="credits">Your video is processed on this device and never sent anywhere.</p>
        )}
      </section>
    </main>
  );
}

interface LaneTesterProps {
  input: InputSource | null;
  order: readonly Lane[];
  showKeys: boolean;
}

function LaneTester({ input, order, showKeys }: LaneTesterProps) {
  const [held, setHeld] = useState<ReadonlySet<Lane>>(new Set());

  useEffect(() => {
    setHeld(new Set());
    return input?.listen(({ type, lane }) => {
      setHeld((previous) => {
        const next = new Set(previous);
        if (type === 'press') next.add(lane);
        else next.delete(lane);
        return next;
      });
    });
  }, [input]);

  return (
    <ul className="lane-tester">
      {order.map((lane) => (
        <li
          key={lane}
          data-held={held.has(lane)}
          style={{ '--lane': LANE_INFO[lane].color } as React.CSSProperties}
        >
          {LANE_INFO[lane].finger}
          {showKeys && ` (${LANE_INFO[lane].keyLabel})`}
        </li>
      ))}
    </ul>
  );
}

interface SliderProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format(value: number): string;
  onChange(value: number): void;
}

function Slider({ label, hint, value, min, max, step, format, onChange }: SliderProps) {
  return (
    <label className="slider">
      <span>
        {label}
        <output>{format(value)}</output>
      </span>
      <input
        type="range"
        {...{ min, max, step, value }}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
