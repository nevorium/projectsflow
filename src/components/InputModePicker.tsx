import { useStore } from '../storage/persisted.ts';
import { type InputMode, settingsStore } from '../storage/settings.ts';
import { Segmented } from './Segmented.tsx';

const OPTIONS: readonly { value: InputMode; label: string }[] = [
  { value: 'oneHand', label: 'One hand' },
  { value: 'twoHands', label: 'Two hands' },
  { value: 'keyboard', label: 'Keyboard' },
];

export function InputModePicker() {
  const { inputMode } = useStore(settingsStore);
  return (
    <Segmented
      label="Play with"
      value={inputMode}
      options={OPTIONS}
      onChange={(mode) => settingsStore.update({ inputMode: mode })}
    />
  );
}
