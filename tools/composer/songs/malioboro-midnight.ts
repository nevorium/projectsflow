import { bass, bonang, clap, gong, hat, kick, lead, openHat, pad, saron } from '../instruments.ts';
import { every, melody, midi, type Score, type ScoreNote } from '../score.ts';

// E F G B C: the closest piano notes to a five-tone pelog scale.
const BALUNGAN = `
  C5 B4 G4 F4 | G4 F4 E4:2 | E4 F4 G4 B4 | C5:2 B4:2 |
  E5 C5 B4 G4 | C5 B4 G4 F4 | G4 B4 G4 F4 | E4:4`;

const HOOK = `
  E5:.5 E5:.5 -:.5 C5:.5 B4:1 G4:1 | F4:.5 G4:.5 B4:1 G4:2 |
  E5:.5 E5:.5 -:.5 C5:.5 B4:1 C5:1 | E5:.5 F5:.5 E5:1 C5:2 |
  G5:.5 F5:.5 -:.5 E5:.5 C5:1 B4:1 | C5:.5 B4:.5 G4:1 F4:2 |
  G4:.5 F4:.5 E4:1 F4:.5 G4:.5 B4:1 | E4:4`;

const HOOK_ROOTS = ['E2', 'E2', 'C2', 'C2', 'F2', 'F2', 'E2', 'E2'];

const INTRO = 0;
const THEME_1 = 4 * 4;
const HOOK_1 = 12 * 4;
const BREAK = 20 * 4;
const THEME_2 = 24 * 4;
const HOOK_2 = 28 * 4;
const OUTRO = 36 * 4;
const END = 40 * 4;

const THEME: ScoreNote[] = [
  ...melody(THEME_1, BALUNGAN),
  ...melody(BREAK, 'C5:2 B4:2 | G4:2 F4:2 | G4:2 B4:2 | E4:4'),
  ...melody(THEME_2, 'E5 C5 B4 G4 | C5 B4 G4 F4 | G4 B4 G4 F4 | E4:4'),
  ...melody(OUTRO, 'C5 B4 G4 F4 | G4 F4 E4:2 | G4:2 F4:2 | E4:4'),
];

const HOOKS: ScoreNote[] = [...melody(HOOK_1, HOOK), ...melody(HOOK_2, HOOK)];

/** Interlocking off-beat pattern that decorates the bar like a pair of bonang players. */
function interlock(from: number, to: number): ScoreNote[] {
  const pattern = ['E5', 'G5', 'F5', 'G5', 'E5', 'C5', 'B4', 'C5'];
  return every(0.5, from, to).map((beat, i) => ({
    beat,
    length: 0.5,
    midi: midi(pattern[i % pattern.length] ?? 'E5'),
  }));
}

function bassLine(from: number): ScoreNote[] {
  return HOOK_ROOTS.flatMap((root, bar) =>
    every(0.5, from + bar * 4, from + bar * 4 + 4).map((beat, i) => ({
      beat,
      length: 0.4,
      midi: midi(root) + (i % 4 === 3 ? 12 : 0),
    })),
  );
}

function chords(from: number): ScoreNote[] {
  const voicings = [
    ['E3', 'G3', 'B3'],
    ['C3', 'G3', 'B3'],
    ['F3', 'A3', 'C4'],
    ['E3', 'G3', 'B3'],
  ];
  return voicings.flatMap((notes, i) =>
    notes.map((note) => ({ beat: from + i * 8, length: 8, midi: midi(note) })),
  );
}

/** House music with a gamelan on top. Original. */
export const malioboroMidnight: Score = {
  id: 'malioboro-midnight',
  bpm: 124,
  beats: END,
  tail: 4,
  play(mixer) {
    const kicks = [...every(1, THEME_1, BREAK), ...every(1, THEME_2, OUTRO + 8)];
    const drums = mixer.bus();
    mixer.hit(drums, kick, kicks, { gain: 1 });
    for (const [from, to] of [
      [HOOK_1, BREAK],
      [HOOK_2, OUTRO],
    ] as const) {
      mixer.hit(drums, clap, every(2, from, to, 1), { gain: 0.55 });
      mixer.hit(drums, openHat, every(1, from, to, 0.5), { gain: 0.35, pan: 0.2 });
      mixer.hit(drums, hat, every(0.25, from, to), { gain: 0.2, pan: -0.3 });
    }
    mixer.hit(drums, hat, every(0.5, THEME_1 + 16, HOOK_1), { gain: 0.3, pan: -0.3 });
    mixer.hit(drums, hat, every(0.5, THEME_2, HOOK_2), { gain: 0.3, pan: -0.3 });
    drums.reverb(0.5, 0.08);

    const low = mixer.bus();
    mixer.play(low, bass, bassLine(HOOK_1), { gain: 0.6 });
    mixer.play(low, bass, bassLine(HOOK_2), { gain: 0.6 });
    mixer.play(low, bass, melody(THEME_1 + 16, 'E2:4 | F2:4 | G2:4 | E2:4'), { gain: 0.5 });
    mixer.play(low, bass, melody(THEME_2, 'E2:4 | F2:4 | G2:4 | E2:4'), { gain: 0.5 });
    low.duck(mixer.seconds(kicks), 0.75, 0.3);

    const warm = mixer.bus();
    mixer.play(warm, pad, [...chords(HOOK_1), ...chords(HOOK_2)], { gain: 0.35 });
    mixer.play(warm, pad, melody(BREAK, 'E3:8 | F3:8'), { gain: 0.4 });
    warm.duck(mixer.seconds(kicks), 0.6, 0.35).reverb(2, 0.3);

    const bronze = mixer.bus();
    mixer.play(bronze, bonang, interlock(INTRO, HOOK_1), { gain: 0.24, pan: 0.45 });
    mixer.play(bronze, bonang, interlock(BREAK, END - 8), { gain: 0.2, pan: 0.45 });
    mixer.play(bronze, saron, THEME, { gain: 0.6, pan: -0.15 });
    mixer.play(bronze, saron, HOOKS, { gain: 0.35, pan: -0.15 });
    const strikes = [
      INTRO,
      INTRO + 8,
      THEME_1,
      THEME_1 + 16,
      HOOK_1,
      BREAK,
      THEME_2,
      HOOK_2,
      OUTRO,
    ];
    for (const beat of [...strikes, END - 4]) {
      mixer.play(bronze, gong, [{ beat, length: 4, midi: midi('E2') }], { gain: 0.7 });
    }
    bronze.reverb(2.2, 0.3);

    const top = mixer.bus();
    mixer.play(top, lead, HOOKS, { gain: 0.5, pan: 0.1 });
    top.echo(mixer.secondsPerBeat * 0.75, 0.35, 0.2).reverb(1.4, 0.15);
  },
};
