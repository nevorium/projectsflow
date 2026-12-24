import { type RefObject, useEffect, useRef } from 'react';
import { LANE_INFO, LANES } from '../core/lanes.ts';
import { pinchDistances } from '../input/pinchDetector.ts';
import { FINGERTIP, HAND_BONES, type HandFrame, LANDMARK } from '../vision/landmarks.ts';
import type { HandCameraState } from './useHandCamera.ts';

interface HandViewProps {
  camera: HandCameraState;
  videoRef: RefObject<HTMLVideoElement | null>;
  pinchDistance: number;
  onRetry(): void;
}

/** Mirrored camera picture with the tracked hand drawn on top. */
export function HandView({ camera, videoRef, pinchDistance, onRetry }: HandViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (camera.status !== 'ready') return;
    return camera.tracker.subscribe((frame) => {
      if (canvasRef.current) drawHands(canvasRef.current, frame, pinchDistance);
    });
  }, [camera, pinchDistance]);

  return (
    <div className="hand-view">
      <video ref={videoRef} muted playsInline aria-label="Your camera" />
      <canvas ref={canvasRef} />
      {camera.status === 'loading' && <p className="hand-view-note">Starting hand tracking…</p>}
      {camera.status === 'failed' && (
        <div className="hand-view-note" role="alert">
          <p>{camera.message}</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

function drawHands(canvas: HTMLCanvasElement, frame: HandFrame, pinchDistance: number): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  canvas.width = 640;
  canvas.height = Math.round(640 / frame.aspect);

  for (const hand of frame.hands) {
    const at = (index: number): [number, number] => {
      const point = hand[index];
      return [(point?.x ?? 0) * canvas.width, (point?.y ?? 0) * canvas.height];
    };
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.strokeStyle = '#ffffffcc';
    context.beginPath();
    for (const [from, to] of HAND_BONES) {
      context.moveTo(...at(from));
      context.lineTo(...at(to));
    }
    context.stroke();

    const dot = (index: number, radius: number, color: string) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(...at(index), radius, 0, Math.PI * 2);
      context.fill();
    };
    dot(LANDMARK.thumbTip, 12, '#ffffff');
    const distances = pinchDistances(hand, frame.aspect);
    for (const lane of LANES) {
      dot(FINGERTIP[lane], distances[lane] < pinchDistance ? 24 : 12, LANE_INFO[lane].color);
    }
  }
}
