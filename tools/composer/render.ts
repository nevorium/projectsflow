/**
 * Renders the built-in songs to `songs/<id>/audio.mp3`.
 *
 *   npm run songs:render             all songs
 *   npm run songs:render kopi-pagi   just one
 *
 * Needs ffmpeg on the PATH, or its location in the FFMPEG environment variable.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { Mixer, SAMPLE_RATE } from './mixer.ts';
import { kopiPagi } from './songs/kopi-pagi.ts';
import { malioboroMidnight } from './songs/malioboro-midnight.ts';
import { mountainKing } from './songs/mountain-king.ts';

const SCORES = [kopiPagi, malioboroMidnight, mountainKing];
const SONGS_DIR = join(import.meta.dirname, '../../songs');

const requested = process.argv.slice(2);
const unknown = requested.filter((id) => !SCORES.some((score) => score.id === id));
if (unknown.length > 0) {
  console.error(`No score named ${unknown.join(', ')}. Try: ${SCORES.map((s) => s.id).join(', ')}`);
  process.exit(1);
}

for (const score of SCORES) {
  if (requested.length > 0 && !requested.includes(score.id)) continue;
  const mixer = new Mixer(score.bpm, score.beats, score.tail);
  score.play(mixer);
  const pcm = mixer.master();
  const output = join(SONGS_DIR, score.id, 'audio.mp3');
  execFileSync(
    process.env.FFMPEG ?? 'ffmpeg',
    [
      ...['-hide_banner', '-loglevel', 'error', '-y'],
      ...['-f', 's16le', '-ar', String(SAMPLE_RATE), '-ac', '2', '-i', 'pipe:0'],
      ...['-codec:a', 'libmp3lame', '-b:a', '160k', '-map_metadata', '-1', output],
    ],
    { input: new Uint8Array(pcm.buffer) },
  );
  console.log(`${score.id}: ${(pcm.length / 2 / SAMPLE_RATE).toFixed(1)} s`);
}
