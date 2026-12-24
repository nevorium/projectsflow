# Architecture

Vite, React and TypeScript, with the track drawn on a 2D canvas. There is no server.

```
src/
  core/        Rules: charts, judging, score, calibration. Plain TypeScript, no browser APIs.
  input/       Turns a keyboard or tracked hands into "lane pressed / released at time t".
  vision/      Camera, and the worker that runs MediaPipe.
  audio/       Playback and the clock that everything is measured against.
  game/        One play-through (GameSession) and the canvas renderer.
  songs/       Finds song folders and describes song.json.
  storage/     Settings and best scores in localStorage.
  components/  Shared React parts.
  screens/     One file per screen.
songs/         The songs themselves.
tools/         Song validator, template, and the synth that renders the built-in songs.
```

`core` imports nothing outside itself. React builds the screens and the score display; the track is
drawn every frame without it.

## From a pinch to a score

```
camera frame -> handWorker -> PinchDetector -> HandInput -> GameSession -> Judge -> ScoreKeeper
 time stamp     21 points     finger, time     lane, time   song time
```

1. `HandTracker` copies each video frame to a worker together with the time it was **captured**. If
   the worker is still busy the frame is skipped, so delay never builds up.
2. `PinchDetector` measures thumb-to-fingertip distance as a fraction of palm length, so it does not
   matter how far away the hand is. A pinch starts below one threshold and ends above a higher one.
   The exact moment is interpolated between the two frames around it.
3. `HandInput` follows up to two hands from frame to frame, with one detector each, and looks up which
   lane the finger hits in the player's `HandLayout`. The model sometimes confuses left and right for
   a frame, so a hand only changes side after several frames agree.
4. `GameSession` converts that moment to song time and subtracts the calibrated offset.
5. `Judge` compares it with the chart.

## Why the timing works

Camera input is slow: the game learns about a pinch some time after it happened. So it never uses the
time an event _arrives_, only the time it _happened_:

- Every event carries a `performance.now()` time stamp.
- `AudioClock` maps that timeline to the audio the player hears at that moment, with output latency
  included.
- `InputSource.reportingDelay` tells the session how long to wait before calling a note missed,
  because the pinch that hits it may still be on its way.
- Calibration measures the delay that remains, separately for hands and keyboard.

## Extending it

- **A new controller** (MIDI, gamepad, another gesture): implement `InputSource` and create it in
  `GameScreen`.
- **Hit windows and scoring:** constants at the top of `core/judge.ts` and `core/score.ts`.
- **Finger layouts:** `core/handLayout.ts`. A new two-hand preset is one entry in `TWO_HAND_PRESETS`
  and one label in `FingerLayoutEditor`.
- **Lane colours and keys:** `core/lanes.ts`. The CSS copies of the colours are in
  `styles/base.css`.
- **The card at the end of a song:** `components/drawScoreCard.ts` draws it on a canvas, so the picture
  on screen is the file the player saves. Cheers and petal counts are in `ResultsScreen`.
- **Another tracking model:** replace `handWorker.ts`. Anything that produces the points in
  `landmarks.ts` will do.

## Known limits

- Tempo is constant for a whole song, and bars are 4/4.
- Tracking runs at the camera's frame rate at best. Many webcams slow down in low light.
- The GPU is used when it is fast. Otherwise tracking moves to the CPU (`HandTracker.load`).
