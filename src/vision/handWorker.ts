import { HandLandmarker } from '@mediapipe/tasks-vision';
import wasmLoaderUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import wasmBinaryUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';
import type { TrackedHand } from './landmarks.ts';
import modelUrl from './models/hand_landmarker.task?url';

export type Delegate = 'GPU' | 'CPU';

export type WorkerRequest =
  { type: 'load'; delegate: Delegate } | { type: 'detect'; image: ImageBitmap; at: number };

export type WorkerResponse =
  | { type: 'ready'; frameTime: number }
  | { type: 'failed'; message: string }
  | { type: 'hands'; at: number; hands: TrackedHand[] };

const MAX_HANDS = 2;

let landmarker: HandLandmarker | null = null;
let lastTimestamp = 0;

const respond = (response: WorkerResponse) => self.postMessage(response);
const absolute = (url: string) => new URL(url, self.location.href).href;

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    if (data.type === 'load') {
      respond({ type: 'ready', frameTime: await load(data.delegate) });
    } else {
      respond({ type: 'hands', at: data.at, hands: detect(data.image, data.at) });
    }
  } catch (error) {
    respond({ type: 'failed', message: error instanceof Error ? error.message : String(error) });
  }
};

/** Returns how long one detection takes, in milliseconds. */
async function load(delegate: Delegate): Promise<number> {
  const detector = await HandLandmarker.createFromOptions(
    { wasmLoaderPath: absolute(wasmLoaderUrl), wasmBinaryPath: absolute(wasmBinaryUrl) },
    {
      baseOptions: { modelAssetPath: absolute(modelUrl), delegate },
      runningMode: 'VIDEO',
      numHands: MAX_HANDS,
    },
  );
  landmarker = detector;

  const blank = new ImageData(320, 240);
  const time = () => {
    const start = performance.now();
    detector.detectForVideo(blank, ++lastTimestamp);
    return performance.now() - start;
  };
  // The first detection compiles shaders and is far slower than the rest. Get it over with while
  // the player is still looking at a loading message, and measure the ones after it.
  time();
  return Math.min(time(), time());
}

function detect(image: ImageBitmap, at: number): TrackedHand[] {
  try {
    // MediaPipe rejects timestamps that do not increase.
    lastTimestamp = Math.max(lastTimestamp + 1, Math.round(at));
    const result = landmarker?.detectForVideo(image, lastTimestamp);
    return (
      result?.landmarks.map((landmarks, index) => ({
        side: result.handedness[index]?.[0]?.categoryName === 'Left' ? 'left' : 'right',
        landmarks: landmarks.map(({ x, y }) => ({ x, y })),
      })) ?? []
    );
  } finally {
    image.close();
  }
}
