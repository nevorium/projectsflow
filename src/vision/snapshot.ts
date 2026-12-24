/** The picture on the camera right now, mirrored as the player sees it. Null without a camera. */
export function takeSnapshot(video: HTMLVideoElement | null): HTMLCanvasElement | null {
  if (!video?.videoWidth) return null;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(-1, 1);
  context.drawImage(video, -canvas.width, 0);
  return canvas;
}
