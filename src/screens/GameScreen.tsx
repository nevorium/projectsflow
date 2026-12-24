import { useCallback, useEffect, useRef, useState } from 'react';
import type { Selection } from '../App.tsx';
import { getAudioContext, loadAudio } from '../audio/audioContext.ts';
import { SongPlayer } from '../audio/songPlayer.ts';
import { HandView } from '../components/HandView.tsx';
import { useHandCamera } from '../components/useHandCamera.ts';
import { useHandInput } from '../components/useHandInput.ts';
import { isIdle } from '../core/handLayout.ts';
import type { JudgeEvent, Judgement } from '../core/judge.ts';
import type { Result, ScoreKeeper } from '../core/score.ts';
import { GameSession } from '../game/gameSession.ts';
import { HighwayRenderer } from '../game/highwayRenderer.ts';
import { controlsFor } from '../input/controls.ts';
import { KeyboardInput } from '../input/keyboardInput.ts';
import { useStore } from '../storage/persisted.ts';
import { inputOffset, settingsStore } from '../storage/settings.ts';
import { takeSnapshot } from '../vision/snapshot.ts';

interface GameScreenProps {
  selection: Selection;
  /** The game plays itself. */
  demo: boolean;
  onExit(): void;
  /** The photo is the last camera picture of the song. Null when playing without a camera. */
  onFinish(result: Result, photo: HTMLCanvasElement | null): void;
}

interface Hud {
  score: number;
  combo: number;
  judgement: Judgement | null;
  early: boolean;
  /** Changes with every judgement so the text animation restarts. */
  count: number;
}

const EMPTY_HUD: Hud = { score: 0, combo: 0, judgement: null, early: false, count: 0 };

export function GameScreen({
  selection: { song, chart },
  demo,
  onExit,
  onFinish,
}: GameScreenProps) {
  const settings = useStore(settingsStore);
  const usesHands = settings.inputMode !== 'keyboard' && !demo;
  const { camera, videoRef, retry } = useHandCamera(usesHands);
  const [audio, setAudio] = useState<AudioBuffer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [handsSeen, setHandsSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState(EMPTY_HUD);
  /** Seconds until the photo is taken, once the last note has been played. */
  const [countdown, setCountdown] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessionRef = useRef<GameSession | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const tracker = camera.status === 'ready' ? camera.tracker : null;
  const twoHands = settings.inputMode === 'twoHands';
  const { handInput, layout } = useHandInput(tracker, settings);
  const bothNeeded = twoHands && !isIdle(layout.left) && !isIdle(layout.right);
  const ready = audio !== null && (!usesHands || (handInput !== null && handsSeen));

  useEffect(() => {
    let current = true;
    loadAudio(song.audioUrl)
      .then((buffer) => current && setAudio(buffer))
      .catch((cause: Error) => current && setError(cause.message));
    return () => {
      current = false;
    };
  }, [song]);

  useEffect(() => {
    if (!handInput || handsSeen) return;
    return handInput.watch(({ hands }) => {
      if (hands.length >= (bothNeeded ? 2 : 1)) setHandsSeen(true);
    });
  }, [handInput, handsSeen, bothNeeded]);

  // Settings cannot change during a song, so a session is built once everything is ready.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    if (!ready || !audio || !canvasRef.current) return;
    const { approachTime, volume, inputMode } = settings;
    const renderer = new HighwayRenderer(canvasRef.current, {
      timing: song,
      controls: controlsFor(settings),
      approachTime,
    });
    const session = new GameSession({
      player: new SongPlayer(getAudioContext(), audio, volume),
      notes: chart.notes,
      input: demo ? null : (handInput ?? new KeyboardInput()),
      inputOffset: demo ? 0 : inputOffset(settings, inputMode),
      onJudge(event: JudgeEvent, score: ScoreKeeper) {
        renderer.onJudge(event);
        setHud(({ count }) => ({
          score: score.score,
          combo: score.combo,
          judgement: event.judgement,
          early: (event.delta ?? 0) < 0,
          count: count + 1,
        }));
      },
      onFinish: (score) => onFinishRef.current(score.result(), takeSnapshot(videoRef.current)),
    });
    sessionRef.current = session;
    session.start();

    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw);
      const songTime = session.tick(now);
      const outro = session.outroLeft(songTime);
      setCountdown(outro === null ? null : Math.ceil(outro));
      renderer.draw({ now, songTime, judge: session.judge, heldLanes: session.heldLanes });
    });
    return () => {
      cancelAnimationFrame(frame);
      session.dispose();
      sessionRef.current = null;
    };
  }, [ready]);

  const pause = useCallback(() => {
    sessionRef.current?.pause();
    setPaused(true);
  }, []);
  const resume = () => {
    sessionRef.current?.resume();
    setPaused(false);
  };

  useEffect(() => {
    if (!ready) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && pause();
    const onVisibility = () => document.hidden && pause();
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ready, pause]);

  const raiseHands = bothNeeded
    ? 'Hold both hands up, palms to the camera'
    : 'Hold one hand up, palm to the camera';

  return (
    <main className={usesHands ? 'game with-camera' : 'game'}>
      <header className="game-bar">
        <div>
          <strong>{song.title}</strong>
          <span>{demo ? 'Demo' : chart.difficulty}</span>
        </div>
        <output className="game-score" aria-label="Score">
          {hud.score.toLocaleString('en', { minimumIntegerDigits: 7, useGrouping: false })}
        </output>
        <button type="button" className="button" onClick={ready ? pause : onExit}>
          {ready ? 'Pause' : 'Back'}
        </button>
      </header>

      <div className="stage">
        <canvas ref={canvasRef} aria-label="Note track" role="img" />
        {usesHands && !paused && countdown !== null && countdown > 0 && (
          <div className="photo-countdown" role="status">
            <p>Pose for your photo!</p>
            <span key={countdown}>{countdown}</span>
          </div>
        )}
        {hud.judgement && !paused && countdown === null && (
          <div className="hud" key={hud.count}>
            {hud.combo >= 5 && <span className="combo">{hud.combo}</span>}
            <span className={`judgement ${hud.judgement}`}>{hud.judgement}</span>
            {(hud.judgement === 'great' || hud.judgement === 'good') && (
              <small>{hud.early ? 'early' : 'late'}</small>
            )}
          </div>
        )}
        {error && (
          <div className="overlay" role="alert">
            <p>{error}</p>
            <button type="button" className="button primary" onClick={onExit}>
              Back to songs
            </button>
          </div>
        )}
        {!ready && !error && (
          <div className="overlay">
            {camera.status === 'failed' ? (
              <>
                <p>The camera is not working</p>
                <button
                  type="button"
                  className="button primary"
                  onClick={() => settingsStore.update({ inputMode: 'keyboard' })}
                >
                  Play with the keyboard
                </button>
              </>
            ) : (
              <p>{handInput ? raiseHands : 'Getting ready…'}</p>
            )}
          </div>
        )}
        {paused && (
          <div className="overlay" role="dialog" aria-label="Paused">
            <p>Paused</p>
            {/* biome-ignore lint/a11y/noAutofocus: moves focus into the dialog that just opened */}
            <button type="button" className="button primary" autoFocus onClick={resume}>
              Resume
            </button>
            <button type="button" className="button" onClick={onExit}>
              Quit song
            </button>
          </div>
        )}
      </div>

      {usesHands && (
        <HandView
          camera={camera}
          videoRef={videoRef}
          input={handInput}
          layout={layout}
          showSides={twoHands}
          onRetry={retry}
        />
      )}
    </main>
  );
}
