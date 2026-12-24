import { type RefObject, useEffect, useRef, useState } from 'react';
import { openCamera } from '../vision/camera.ts';
import { HandTracker } from '../vision/handTracker.ts';

export type HandCameraState =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'ready'; tracker: HandTracker }
  | { status: 'failed'; message: string };

let loadingTracker: Promise<HandTracker> | null = null;

/** The model takes a moment to load, so one tracker is kept for the life of the page. */
function sharedTracker(): Promise<HandTracker> {
  loadingTracker ??= HandTracker.load().catch(() => {
    loadingTracker = null;
    throw new Error(
      'Hand tracking could not start in this browser. You can play with the keyboard.',
    );
  });
  return loadingTracker;
}

/** Runs the camera and hand tracking while the component is mounted and `enabled`. */
export function useHandCamera(enabled: boolean): {
  camera: HandCameraState;
  videoRef: RefObject<HTMLVideoElement | null>;
  retry(): void;
} {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<HandCameraState>({ status: enabled ? 'loading' : 'off' });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt re-runs the effect
  useEffect(() => {
    const video = videoRef.current;
    if (!enabled || !video) return;
    const abort = new AbortController();
    let unfollow = () => {};
    setCamera({ status: 'loading' });
    Promise.all([sharedTracker(), openCamera(video, abort.signal)])
      .then(([tracker]) => {
        if (abort.signal.aborted) return;
        unfollow = tracker.follow(video);
        setCamera({ status: 'ready', tracker });
      })
      .catch((error: unknown) => {
        if (abort.signal.aborted) return;
        abort.abort();
        setCamera({ status: 'failed', message: (error as Error).message });
      });
    return () => {
      unfollow();
      abort.abort();
    };
  }, [enabled, attempt]);

  return { camera, videoRef, retry: () => setAttempt((count) => count + 1) };
}
