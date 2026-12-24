/**
 * Creates `songs/<id>/` with a filled-in template.
 *
 *   npm run songs:new my-song 120
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SongData } from '../src/songs/songSchema.ts';

const [id, bpmText] = process.argv.slice(2);
const bpm = Number(bpmText);
if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || !Number.isFinite(bpm) || bpm <= 0) {
  console.error(
    'Usage: npm run songs:new <id> <bpm>\nThe id is lower-case words joined by dashes.',
  );
  process.exit(1);
}

const folder = join(import.meta.dirname, '../songs', id);
const song: SongData = {
  title: id,
  artist: 'Artist name',
  bpm,
  offset: 0,
  previewStart: 0,
  audio: 'audio.mp3',
  license: 'CC-BY-4.0',
  source: 'https://link-to-the-original',
  attribution: '"Title" by Artist, CC BY 4.0',
  charts: [{ difficulty: 'easy', file: 'easy.chart', charter: 'Your name' }],
};
const chart = `// ${id} (easy)
// index, middle, ring, pinky

// bar 1
1000
0100
0010
0001
,
// bar 2
2000
0000
3000
0000
`;

try {
  mkdirSync(folder);
} catch {
  console.error(`songs/${id} already exists.`);
  process.exit(1);
}
writeFileSync(join(folder, 'song.json'), `${JSON.stringify(song, null, 2)}\n`);
writeFileSync(join(folder, 'easy.chart'), chart);
console.log(`Created songs/${id}. Next: add audio.mp3, edit song.json, then chart it.`);
