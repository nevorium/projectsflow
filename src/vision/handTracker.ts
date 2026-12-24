import type { Delegate, WorkerRequest, WorkerResponse } from './handWorker.ts';
import type { HandFrame } from './landmarks.ts';

type FrameListener = (frame: HandFrame) => void;

interface StartedWorker {
  worker: Worker;
  /** Milliseconds per detection. */
  frameTime: number;
}

/** A GPU slower than this (ms) cannot keep up with a camera, so the CPU is tried as well. */
const SLOW_FRAME = 30;

/**
 * Finds hands in a video, on a worker so the 10-30 ms of inference never delays a drawn frame.
 * Everything runs on this device; no image leaves it.
 */
export class HandTracker {
  private readonly worker: Worker;
  private readonly listeners = new Set<FrameListener>();
  /** Only one frame is in flight. Newer frames are skipped rather than queued. */
  private busy = false;
  private aspect = 1;

  private constructor(worker: Worker) {
    this.worker = worker;
    this.worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      this.busy = false;
      if (data.type === 'failed') console.error('Hand tracking:', data.message);
      if (data.type !== 'hands') return;
      const frame: HandFrame = { at: data.at, aspect: this.aspect, hands: data.hands };
      for (const listener of this.listeners) listener(frame);
    };
  }

  static async load(): Promise<HandTracker> {
    const gpu = await startWorker('GPU').catch((error: unknown) => {
      console.warn('Hand tracking on the GPU is unavailable, using the CPU.', error);
      return null;
    });
    if (gpu && gpu.frameTime < SLOW_FRAME) return new HandTracker(gpu.worker);

    // Browsers without a usable GPU emulate one, many times slower than running on the CPU.
    // The MediaPipe runtime can only be set up once per worker, so this needs a second one.
    const cpu = await startWorker('CPU').catch((error: unknown) => {
      if (!gpu) throw error;
      return null;
    });
    const [best, other] = gpu && (!cpu || gpu.frameTime <= cpu.frameTime) ? [gpu, cpu] : [cpu, gpu];
    other?.worker.terminate();
    if (!best) throw new Error('Neither delegate started.');
    return new HandTracker(best.worker);
  }

  subscribe(listener: FrameListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Tracks every frame of the video until the returned function is called. */
  follow(video: HTMLVideoElement): () => void {
    let handle = 0;
    const onFrame: VideoFrameRequestCallback = (now, { captureTime, presentationTime }) => {
      handle = video.requestVideoFrameCallback(onFrame);
      // `captureTime` leaves out the camera's own delay; not every browser reports it.
      void this.detect(video, captureTime ?? presentationTime ?? now);
    };
    handle = video.requestVideoFrameCallback(onFrame);
    return () => video.cancelVideoFrameCallback(handle);
  }

  private async detect(video: HTMLVideoElement, at: number): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const image = await createImageBitmap(video);
      this.aspect = image.width / image.height;
      this.worker.postMessage({ type: 'detect', image, at } satisfies WorkerRequest, [image]);
    } catch {
      // The video stopped between the callback and the copy.
      this.busy = false;
    }
  }
}

function startWorker(delegate: Delegate): Promise<StartedWorker> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./handWorker.ts', import.meta.url), { type: 'module' });
    const fail = (message: string) => {
      worker.terminate();
      reject(new Error(message));
    };
    worker.onerror = (event) => fail(event.message || 'The hand tracking worker did not start.');
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.type === 'ready') resolve({ worker, frameTime: data.frameTime });
      else if (data.type === 'failed') fail(data.message);
    };
    worker.postMessage({ type: 'load', delegate } satisfies WorkerRequest);
  });
}
