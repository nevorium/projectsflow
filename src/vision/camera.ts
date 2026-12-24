/** Opens the front camera into `video` and turns it off again when `signal` aborts. */
export async function openCamera(video: HTMLVideoElement, signal: AbortSignal): Promise<void> {
  if (!navigator.mediaDevices) {
    throw new Error('The camera only works on a secure page. Open the game over https.');
  }
  const stream = await navigator.mediaDevices
    .getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
        // Every extra frame per second makes pinch timing sharper.
        frameRate: { ideal: 60 },
      },
    })
    .catch((error: unknown) => {
      throw new Error(explain(error));
    });

  const close = () => {
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
  };
  if (signal.aborted) {
    close();
    return;
  }
  signal.addEventListener('abort', close, { once: true });
  video.srcObject = stream;
  await video.play();
}

function explain(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') {
    return window.self === window.top
      ? 'The camera is blocked. Allow it in the address bar, then try again.'
      : 'This embedded page cannot use the camera. Open the game in its own tab.';
  }
  if (name === 'NotFoundError')
    return 'No camera was found. Connect one, or play with the keyboard.';
  if (name === 'NotReadableError')
    return 'Another app is using the camera. Close it, then try again.';
  return 'The camera could not be started. Try again, or play with the keyboard.';
}
