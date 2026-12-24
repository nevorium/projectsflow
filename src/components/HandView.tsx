import { type RefObject, useEffect, useRef } from 'react';
import { FINGERS, type HandLayout } from '../core/handLayout.ts';
import { LANE_INFO, type Lane } from '../core/lanes.ts';
import type { HandInput, PlayingHands } from '../input/handInput.ts';
import { FINGERTIP, HAND_BONES, LANDMARK } from '../vision/landmarks.ts';
import type { HandCameraState } from './useHandCamera.ts';

interface HandViewProps {
  camera: HandCameraState;
  videoRef: RefObject<HTMLVideoElement | null>;
  input: HandInput | null;
  layout: HandLayout;
  /** Marks each hand L or R, so the player can see that they were told apart. */
  showSides: boolean;
  onRetry(): void;
}

/** Mirrored camera picture with the tracked hands on top, fingertips in the colour they hit. */
export function HandView({ camera, videoRef, input, layout, showSides, onRetry }: HandViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(
    () =>
      input?.watch((hands) => {
        if (canvasRef.current) drawHands(canvasRef.current, hands, layout, showSides);
      }),
    [input, layout, showSides],
  );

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

const UNUSED_FINGER = '#8a8db0';

function drawHands(
  canvas: HTMLCanvasElement,
  { hands, aspect }: PlayingHands,
  layout: HandLayout,
  showSides: boolean,
): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  canvas.width = 640;
  canvas.height = Math.round(640 / aspect);

  for (const { landmarks, side, heldLane } of hands) {
    const at = (index: number): [number, number] => {
      const point = landmarks[index];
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
    for (const finger of FINGERS) {
      const lane = layout[side][finger];
      dot(FINGERTIP[finger], lane === null ? 7 : 12, laneColor(lane));
    }
    dot(LANDMARK.thumbTip, heldLane === null ? 12 : 24, laneColor(heldLane, '#ffffff'));

    if (showSides) {
      dot(LANDMARK.wrist, 20, '#ffffff');
      context.save();
      context.translate(...at(LANDMARK.wrist));
      // The canvas is mirrored together with the video; turn the letter back around.
      context.scale(-1, 1);
      context.fillStyle = '#14173f';
      context.font = '700 26px sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(side === 'left' ? 'L' : 'R', 0, 2);
      context.restore();
    }
  }
}

function laneColor(lane: Lane | null, fallback = UNUSED_FINGER): string {
  return lane === null ? fallback : LANE_INFO[lane].color;
}
