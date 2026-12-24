import { useState } from 'react';
import type { Result } from './core/score.ts';
import { GameScreen } from './screens/GameScreen.tsx';
import { HomeScreen } from './screens/HomeScreen.tsx';
import { ResultsScreen } from './screens/ResultsScreen.tsx';
import { SetupScreen } from './screens/SetupScreen.tsx';
import type { Chart, Song } from './songs/catalog.ts';
import { SONGS } from './songs/catalog.ts';
import type { Difficulty } from './songs/songSchema.ts';
import { recordScore, scoreKey } from './storage/bestScores.ts';

export interface Selection {
  song: Song;
  chart: Chart;
}

type Screen =
  | { name: 'home' }
  | { name: 'setup' }
  | { name: 'game'; demo: boolean }
  | { name: 'results'; result: Result; photo: HTMLCanvasElement | null; isBest: boolean };

function select(song: Song, difficulty: Difficulty): Selection {
  const chart = song.charts.find((c) => c.difficulty === difficulty) ?? song.charts[0];
  if (!chart) throw new Error(`${song.id} has no charts`);
  return { song, chart };
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [selection, setSelection] = useState<Selection>(() => {
    const [first] = SONGS;
    if (!first) throw new Error('There are no songs in songs/');
    return select(first, 'easy');
  });
  const goHome = () => setScreen({ name: 'home' });

  switch (screen.name) {
    case 'home':
      return (
        <HomeScreen
          songs={SONGS}
          selection={selection}
          onSelect={(song, difficulty) => setSelection(select(song, difficulty))}
          onPlay={(demo) => setScreen({ name: 'game', demo })}
          onSetup={() => setScreen({ name: 'setup' })}
        />
      );
    case 'setup':
      return <SetupScreen onDone={goHome} />;
    case 'game':
      return (
        <GameScreen
          selection={selection}
          demo={screen.demo}
          onExit={goHome}
          onFinish={(result, photo) => {
            if (screen.demo) return goHome();
            const key = scoreKey(selection.song.id, selection.chart.difficulty);
            setScreen({ name: 'results', result, photo, isBest: recordScore(key, result) });
          }}
        />
      );
    case 'results':
      return (
        <ResultsScreen
          selection={selection}
          result={screen.result}
          photo={screen.photo}
          isBest={screen.isBest}
          onReplay={() => setScreen({ name: 'game', demo: false })}
          onHome={goHome}
        />
      );
  }
}
