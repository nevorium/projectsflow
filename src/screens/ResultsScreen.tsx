import { useState } from 'react';
import type { Selection } from '../App.tsx';
import type { Judgement } from '../core/judge.ts';
import type { Result } from '../core/score.ts';
import { inputOffset, setInputOffset, settingsStore } from '../storage/settings.ts';

interface ResultsScreenProps {
  selection: Selection;
  result: Result;
  isBest: boolean;
  onReplay(): void;
  onHome(): void;
}

const JUDGEMENTS: readonly Judgement[] = ['perfect', 'great', 'good', 'miss'];
/** A smaller bias than this is not worth correcting. */
const NOTICEABLE_BIAS = 0.02;

export function ResultsScreen({ selection, result, isBest, onReplay, onHome }: ResultsScreenProps) {
  const total = JUDGEMENTS.reduce((sum, judgement) => sum + result.counts[judgement], 0);

  return (
    <main className="results">
      <p className={`grade grade-${result.grade}`}>
        <span className="visually-hidden">Grade </span>
        {result.grade}
      </p>
      <div className="results-body">
        <h1>{selection.song.title}</h1>
        <p className="results-score">
          {result.score.toLocaleString()}
          {isBest && <strong>New best</strong>}
        </p>
        <dl className="counts">
          {JUDGEMENTS.map((judgement) => (
            <div key={judgement} className={judgement}>
              <dt>{judgement}</dt>
              <dd>{result.counts[judgement]}</dd>
              <span
                style={{ width: `${(result.counts[judgement] / Math.max(1, total)) * 100}%` }}
              />
            </div>
          ))}
        </dl>
        <p>{result.fullCombo ? 'Full combo!' : `Longest combo: ${result.maxCombo}`}</p>
        <TimingTip meanDelta={result.meanDelta} />
        <div className="actions">
          <button type="button" className="button primary" onClick={onReplay}>
            Play again
          </button>
          <button type="button" className="button" onClick={onHome}>
            Songs
          </button>
        </div>
      </div>
    </main>
  );
}

function TimingTip({ meanDelta }: { meanDelta: number | null }) {
  const [applied, setApplied] = useState(false);
  if (meanDelta === null || Math.abs(meanDelta) < NOTICEABLE_BIAS) return null;
  if (applied) return <p className="tip">Timing adjusted. It applies from your next song.</p>;

  const apply = () => {
    const settings = settingsStore.get();
    setInputOffset(settings.inputMode, inputOffset(settings, settings.inputMode) + meanDelta);
    setApplied(true);
  };
  const milliseconds = Math.round(Math.abs(meanDelta) * 1000);
  return (
    <div className="tip">
      <p>
        You were {milliseconds} ms {meanDelta > 0 ? 'late' : 'early'} on average. That can be your
        camera or speakers rather than you.
      </p>
      <button type="button" className="button" onClick={apply}>
        Adjust timing
      </button>
    </div>
  );
}
