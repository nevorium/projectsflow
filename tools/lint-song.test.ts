import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { lintSong } from './lint-song.ts';

const SONG = {
  title: 'Test',
  artist: 'Tester',
  bpm: 120,
  offset: 0,
  previewStart: 0,
  audio: 'audio.mp3',
  license: 'CC0-1.0',
  source: 'https://example.com',
  attribution: 'Test',
  charts: [{ difficulty: 'easy', file: 'easy.chart', charter: 'Tester' }],
};

let folder: string;
const write = (song: object, chart = '1000\n0100\n0010\n0001') => {
  writeFileSync(join(folder, 'song.json'), JSON.stringify(song));
  writeFileSync(join(folder, 'easy.chart'), chart);
};

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'jepit-'));
  writeFileSync(join(folder, 'audio.mp3'), 'x');
});
afterEach(() => rmSync(folder, { recursive: true }));

it('accepts a complete song', () => {
  write(SONG);
  expect(lintSong(folder)).toEqual([]);
});

it('rejects licences that do not allow sharing', () => {
  write({ ...SONG, license: 'All rights reserved' });
  expect(lintSong(folder).join()).toContain('license');
});

it('requires a link for CC BY songs', () => {
  write({ ...SONG, license: 'CC-BY-4.0', source: 'a friend' });
  expect(lintSong(folder).join()).toContain('source');
});

it('points at the chart line that is wrong', () => {
  write(SONG, '1000\n01000');
  expect(lintSong(folder).join()).toContain('easy.chart: line 2');
});

it('finds notes a hand cannot play', () => {
  write(SONG, '1110');
  expect(lintSong(folder).join()).toContain('more than two fingers');
  write(SONG, '1000\n'.repeat(16));
  expect(lintSong(folder).join()).toContain('too soon');
});

it('wants notes at the same time to be split between the hands', () => {
  write(SONG, '1100');
  expect(lintSong(folder).join()).toContain('lanes 1 and 2');
  write(SONG, '1010');
  expect(lintSong(folder)).toEqual([]);
});
