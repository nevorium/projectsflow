import { type Note, parseChart } from '../core/chart.ts';
import type { Difficulty, SongData } from './songSchema.ts';

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

export interface Chart {
  difficulty: Difficulty;
  charter: string;
  notes: readonly Note[];
}

export interface Song extends Omit<SongData, 'charts' | 'audio'> {
  /** Folder name; also the key for saved scores. */
  id: string;
  audioUrl: string;
  charts: readonly Chart[];
}

// Vite finds the files at build time, so adding a folder to `songs/` is all it takes.
const songFiles = import.meta.glob<SongData>('/songs/*/song.json', {
  eager: true,
  import: 'default',
});
const chartFiles = import.meta.glob<string>('/songs/*/*.chart', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const audioFiles = import.meta.glob<string>('/songs/*/*.{mp3,ogg,m4a,flac,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const SONGS: readonly Song[] = Object.entries(songFiles)
  .map(([path, { charts, audio, ...data }]) => {
    const folder = path.slice(0, path.lastIndexOf('/'));
    return {
      ...data,
      id: folder.slice(folder.lastIndexOf('/') + 1),
      audioUrl: requireFile(audioFiles, `${folder}/${audio}`),
      charts: charts.map(({ file, ...chart }) => ({
        ...chart,
        notes: parseChart(requireFile(chartFiles, `${folder}/${file}`), data),
      })),
    };
  })
  .sort((a, b) => a.bpm - b.bpm);

function requireFile(files: Record<string, string>, path: string): string {
  const file = files[path];
  if (file === undefined) throw new Error(`${path} is listed in song.json but does not exist`);
  return file;
}
