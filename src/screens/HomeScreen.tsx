import type { Selection } from '../App.tsx';
import { Kawung } from '../components/Kawung.tsx';
import { Segmented } from '../components/Segmented.tsx';
import { LANE_INFO, LANES } from '../core/lanes.ts';
import type { Song } from '../songs/catalog.ts';
import type { Difficulty } from '../songs/songSchema.ts';
import { bestScoreStore, scoreKey } from '../storage/bestScores.ts';
import { useStore } from '../storage/persisted.ts';
import { type InputMode, settingsStore } from '../storage/settings.ts';
import { usePreview } from './usePreview.ts';

interface HomeScreenProps {
  songs: readonly Song[];
  selection: Selection;
  onSelect(song: Song, difficulty: Difficulty): void;
  onPlay(demo: boolean): void;
  onSetup(): void;
}

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

const INPUT_MODES: readonly { value: InputMode; label: string; detail: string }[] = [
  { value: 'hands', label: 'Hands', detail: 'Webcam' },
  {
    value: 'keyboard',
    label: 'Keyboard',
    detail: LANES.map((l) => LANE_INFO[l].keyLabel).join(' '),
  },
];

export function HomeScreen({ songs, selection, onSelect, onPlay, onSetup }: HomeScreenProps) {
  const settings = useStore(settingsStore);
  const best = useStore(bestScoreStore);
  const preview = usePreview(settings.volume * 0.7);
  const { song, chart } = selection;

  return (
    <main className="home">
      <header className="home-intro">
        <h1>Jepit</h1>
        <p>Pinch your thumb to a finger, on the beat, in front of your webcam.</p>
        <ul className="finger-legend" aria-label="Finger colours">
          {LANES.map((lane) => (
            <li key={lane} style={{ background: LANE_INFO[lane].color }}>
              {LANE_INFO[lane].finger}
            </li>
          ))}
        </ul>
        <Kawung className="home-mark" />
      </header>

      <section className="song-list" aria-label="Songs">
        {songs.map((item) => (
          <button
            type="button"
            key={item.id}
            className="song-row"
            aria-pressed={item.id === song.id}
            onClick={() => {
              onSelect(item, chart.difficulty);
              preview(item);
            }}
          >
            <strong>{item.title}</strong>
            <span>{item.artist}</span>
            <span className="song-bpm">{item.bpm} BPM</span>
          </button>
        ))}
      </section>

      <section className="song-detail" aria-label="Selected song">
        <h2>{song.title}</h2>
        <Segmented
          label="Difficulty"
          value={chart.difficulty}
          options={song.charts.map(({ difficulty, notes }) => {
            const record = best[scoreKey(song.id, difficulty)];
            return {
              value: difficulty,
              label: DIFFICULTY_LABEL[difficulty],
              detail: record
                ? `Best ${record.grade}, ${record.score.toLocaleString()}`
                : `${notes.length} notes`,
            };
          })}
          onChange={(difficulty) => onSelect(song, difficulty)}
        />
        <Segmented
          label="Play with"
          value={settings.inputMode}
          options={INPUT_MODES}
          onChange={(inputMode) => settingsStore.update({ inputMode })}
        />
        <div className="actions">
          <button type="button" className="button primary" onClick={() => onPlay(false)}>
            Play
          </button>
          <button type="button" className="button" onClick={() => onPlay(true)}>
            Watch demo
          </button>
          <button type="button" className="button" onClick={onSetup}>
            Setup
          </button>
        </div>
        <p className="credits">
          {song.attribution} {song.license}. Chart by {chart.charter}.
        </p>
      </section>
    </main>
  );
}
