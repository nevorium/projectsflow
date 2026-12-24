import { LANE_INFO, LANES, type Lane } from '../core/lanes.ts';
import type { InputSource, LaneListener } from './inputSource.ts';

const LANE_BY_CODE = new Map<string, Lane>(LANES.map((lane) => [LANE_INFO[lane].keyCode, lane]));

export class KeyboardInput implements InputSource {
  readonly reportingDelay = 0;

  listen(listener: LaneListener): () => void {
    const report = (type: 'press' | 'release') => (event: KeyboardEvent) => {
      const lane = LANE_BY_CODE.get(event.code);
      if (lane === undefined || event.repeat) return;
      listener({ type, lane, at: event.timeStamp });
    };
    const onDown = report('press');
    const onUp = report('release');
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }
}
