import {
  FINGER_NAMES,
  FINGERS,
  type FingerLanes,
  matchPreset,
  ONE_HAND_LANES,
  type Side,
  TWO_HAND_PRESETS,
  type TwoHandPreset,
  unreachableLanes,
  withFinger,
} from '../core/handLayout.ts';
import { LANE_INFO, type Lane } from '../core/lanes.ts';
import { controlsFor, handLayout } from '../input/controls.ts';
import { useStore } from '../storage/persisted.ts';
import { settingsStore } from '../storage/settings.ts';
import { Segmented } from './Segmented.tsx';

const PRESETS: readonly { value: TwoHandPreset; label: string; detail: string }[] = [
  { value: 'split', label: 'Split', detail: 'Two tiles per hand' },
  { value: 'mirror', label: 'Mirror', detail: 'Same finger, same tile' },
  { value: 'parallel', label: 'Parallel', detail: 'Tiles in screen order' },
];

/** Chooses which finger hits which tile, for the hand or hands being played with. */
export function FingerLayoutEditor() {
  const settings = useStore(settingsStore);
  const { mainHand, oneHandLanes, twoHandLayout } = settings;
  const twoHands = settings.inputMode === 'twoHands';
  const { order } = controlsFor(settings);
  const missing = unreachableLanes(handLayout(settings));
  const tileNumber = (lane: Lane) => order.indexOf(lane) + 1;

  const columns: readonly { side: Side; lanes: FingerLanes }[] = twoHands
    ? [
        { side: 'left', lanes: twoHandLayout.left },
        { side: 'right', lanes: twoHandLayout.right },
      ]
    : [{ side: mainHand, lanes: oneHandLanes }];

  const change = (side: Side, lanes: FingerLanes) =>
    settingsStore.update(
      twoHands ? { twoHandLayout: { ...twoHandLayout, [side]: lanes } } : { oneHandLanes: lanes },
    );

  return (
    <div className="finger-layout">
      {twoHands && (
        <Segmented
          label="Two-hand layout"
          value={matchPreset(twoHandLayout)}
          options={PRESETS}
          onChange={(preset) => settingsStore.update({ twoHandLayout: TWO_HAND_PRESETS[preset] })}
        />
      )}
      <table>
        <caption>
          {twoHands ? 'Or choose a tile for each finger' : 'Tile for each finger'}
          <small>Tile 1 is on the left.</small>
        </caption>
        <thead>
          <tr>
            <th scope="col">Finger</th>
            {columns.map(({ side }) => (
              <th key={side} scope="col">
                {side === 'left' ? 'Left hand' : 'Right hand'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FINGERS.map((finger) => (
            <tr key={finger}>
              <th scope="row">{FINGER_NAMES[finger]}</th>
              {columns.map(({ side, lanes }) => {
                const lane = lanes[finger];
                return (
                  <td key={side}>
                    <select
                      aria-label={`${side} ${FINGER_NAMES[finger]}`}
                      value={lane ?? 'off'}
                      style={lane === null ? undefined : { borderColor: LANE_INFO[lane].color }}
                      onChange={({ target }) =>
                        change(
                          side,
                          withFinger(
                            lanes,
                            finger,
                            target.value === 'off' ? null : (Number(target.value) as Lane),
                          ),
                        )
                      }
                    >
                      {order.map((option) => (
                        <option key={option} value={option}>
                          Tile {tileNumber(option)}
                        </option>
                      ))}
                      <option value="off">Off</option>
                    </select>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {missing.length > 0 && (
        <p className="warning" role="status">
          No finger hits tile {missing.map(tileNumber).sort().join(' or ')}, so those notes will
          always be missed.
        </p>
      )}
      {!twoHands && oneHandLanes.some((lane, finger) => lane !== ONE_HAND_LANES[finger]) && (
        <button
          type="button"
          className="button"
          onClick={() => settingsStore.update({ oneHandLanes: ONE_HAND_LANES })}
        >
          Reset fingers
        </button>
      )}
    </div>
  );
}
