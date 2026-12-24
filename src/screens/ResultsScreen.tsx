import { useEffect, useState } from 'react';
import type { Selection } from '../App.tsx';
import { getAudioContext } from '../audio/audioContext.ts';
import { playFanfare } from '../audio/fanfare.ts';
import { PetalBurst } from '../components/PetalBurst.tsx';
import { ScoreCard } from '../components/ScoreCard.tsx';
import type { Judgement } from '../core/judge.ts';
import type { Grade, Result } from '../core/score.ts';
import { DIFFICULTY_LABEL } from '../songs/catalog.ts';
import { inputOffset, setInputOffset, settingsStore } from '../storage/settings.ts';

interface ResultsScreenProps {
  selection: Selection;
  result: Result;
  photo: HTMLCanvasElement | null;
  isBest: boolean;
  onReplay(): void;
  onHome(): void;
}

const CHEERS: Record<Grade, string> = {
  S: 'Superstar!',
  A: 'What a show!',
  B: 'Nicely played!',
  C: 'You made it!',
  D: 'Good try!',
};
const PETALS: Record<Grade, number> = { S: 220, A: 160, B: 110, C: 70, D: 24 };

const JUDGEMENTS: readonly Judgement[] = ['perfect', 'great', 'good', 'miss'];
/** A smaller bias than this is not worth correcting. */
const NOTICEABLE_BIAS = 0.02;

export function ResultsScreen({
  selection: { song, chart },
  result,
  photo,
  isBest,
  onReplay,
  onHome,
}: ResultsScreenProps) {
  const { grade, fullCombo, maxCombo } = result;
  const total = JUDGEMENTS.reduce((sum, judgement) => sum + result.counts[judgement], 0);

  useEffect(() => playFanfare(getAudioContext(), grade, settingsStore.get().volume), [grade]);

  return (
    <main className="results">
      {photo && <div className="flash" />}
      <PetalBurst count={fullCombo ? PETALS.S : PETALS[grade]} />
      <ScoreCard
        content={{
          photo,
          title: song.title,
          difficulty: DIFFICULTY_LABEL[chart.difficulty],
          result,
        }}
        fileName={`jepit-${song.id}-${chart.difficulty}-${grade}.jpg`}
      />
      <div className="results-body">
        <h1>{fullCombo ? 'Full combo!' : CHEERS[grade]}</h1>
        <p>
          {song.title}, {DIFFICULTY_LABEL[chart.difficulty]}
        </p>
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
        <p>
          {fullCombo ? 'Combo' : 'Longest combo'}: {maxCombo}
        </p>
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
