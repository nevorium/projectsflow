import { useMemo } from 'react';
import type { HandLayout } from '../core/handLayout.ts';
import { handLayout } from '../input/controls.ts';
import { HandInput } from '../input/handInput.ts';
import type { Settings } from '../storage/settings.ts';
import type { HandTracker } from '../vision/handTracker.ts';

/** Hand input that follows the settings. Null until the camera is ready. */
export function useHandInput(
  tracker: HandTracker | null,
  { inputMode, oneHandLanes, twoHandLayout, pinchDistance }: Settings,
): { handInput: HandInput | null; layout: HandLayout } {
  const layout = useMemo(
    () => handLayout({ inputMode, oneHandLanes, twoHandLayout }),
    [inputMode, oneHandLanes, twoHandLayout],
  );
  const handInput = useMemo(
    () => tracker && new HandInput(tracker, { pinchDistance, layout }),
    [tracker, pinchDistance, layout],
  );
  return { handInput, layout };
}
