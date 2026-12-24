/** Checks every folder in `songs/`. Run with `npm run songs:validate`. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { lintSong } from './lint-song.ts';

const SONGS_DIR = join(import.meta.dirname, '../songs');

let failed = false;
for (const entry of readdirSync(SONGS_DIR, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const problems = lintSong(join(SONGS_DIR, entry.name));
  console.log(`${problems.length === 0 ? 'ok  ' : 'FAIL'} ${entry.name}`);
  for (const problem of problems) console.log(`     ${problem}`);
  failed ||= problems.length > 0;
}
process.exitCode = failed ? 1 : 0;
