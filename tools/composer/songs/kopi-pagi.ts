import { bass, electricPiano, hat, kick, pad, snare } from '../instruments.ts';
import { every, melody, midi, type Score, type ScoreNote } from '../score.ts';

const VERSE = `
  A4:1 C5:1 A4:.5 G4:.5 F4:1 | A4:1.5 F4:.5 D4:2 |
  Bb4:1 D5:1 Bb4:.5 A4:.5 G4:1 | E4:1 G4:1 Bb4:2 |
  A4:1 C5:1 E5:.5 C5:.5 A4:1 | F5:1.5 D5:.5 A4:2 |
  Bb4:.5 C5:.5 D5:1 C5:.5 Bb4:.5 G4:1 | A4:.5 G4:.5 E4:1 G4:2`;

const CHORUS = `
  D5:2 F5:1 D5:1 | C5:2 E5:1 C5:1 |
  Bb4:1 A4:.5 G4:.5 Bb4:1 D5:1 | C5:3 -:1 |
  F5:1 D5:1 Bb4:1 D5:1 | E5:1 C5:1 A4:1 C5:1 |
  D5:.5 Bb4:.5 G4:1 Bb4:1 D5:1 | E5:2 C5:2`;

const CHORDS = {
  F: ['F2', 'A3', 'C4', 'E4'],
  Dm: ['D2', 'F3', 'A3', 'C4'],
  Gm: ['G2', 'F3', 'Bb3', 'D4'],
  C: ['C2', 'E3', 'Bb3', 'D4'],
  Bb: ['Bb1', 'F3', 'A3', 'D4'],
  Am: ['A1', 'E3', 'G3', 'C4'],
} as const;

type ChordName = keyof typeof CHORDS;

const VERSE_CHORDS: ChordName[] = ['F', 'Dm', 'Gm', 'C'];
const CHORUS_CHORDS: ChordName[] = ['Bb', 'Am', 'Gm', 'C'];

const INTRO = 0;
const VERSE_1 = 4 * 4;
const CHORUS_1 = 12 * 4;
const VERSE_2 = 20 * 4;
const OUTRO = 28 * 4;
const END = 30 * 4;

const LEAD: ScoreNote[] = [
  ...melody(VERSE_1, VERSE),
  ...melody(CHORUS_1, CHORUS),
  ...melody(VERSE_2, VERSE),
  ...melody(OUTRO, 'A4:1 C5:1 E5:2 | F5:4'),
];

/** Lo-fi, warm and slow: the tutorial-friendly song. Original. */
export const kopiPagi: Score = {
  id: 'kopi-pagi',
  bpm: 88,
  beats: END,
  tail: 2.5,
  play(mixer) {
    const bars: ChordName[] = [
      ...VERSE_CHORDS,
      ...VERSE_CHORDS,
      ...VERSE_CHORDS,
      ...CHORUS_CHORDS,
      ...CHORUS_CHORDS,
      ...VERSE_CHORDS,
      ...VERSE_CHORDS,
      'Gm',
      'F',
    ];
    const chordNotes: ScoreNote[] = [];
    const padNotes: ScoreNote[] = [];
    const bassNotes: ScoreNote[] = [];
    bars.forEach((name, bar) => {
      const [root, ...upper] = CHORDS[name];
      const beat = bar * 4;
      for (const note of upper) {
        chordNotes.push({ beat, length: 1.4, midi: midi(note) });
        chordNotes.push({ beat: beat + 2.5, length: 1.2, midi: midi(note) });
        padNotes.push({ beat, length: 4, midi: midi(note) });
      }
      bassNotes.push({ beat, length: 1.75, midi: midi(root) });
      bassNotes.push({ beat: beat + 2.5, length: 1, midi: midi(root) + 7 });
    });

    const drums = mixer.bus();
    mixer.hit(drums, kick, every(4, VERSE_1, OUTRO), { gain: 0.9 });
    mixer.hit(drums, kick, every(4, VERSE_1, OUTRO, 2.5), { gain: 0.7 });
    mixer.hit(drums, snare, every(2, VERSE_1, OUTRO, 1), { gain: 0.5 });
    mixer.hit(drums, hat, every(0.5, INTRO + 8, OUTRO), { gain: 0.35, pan: 0.25 });
    drums.reverb(0.6, 0.12);

    const keys = mixer.bus();
    mixer.play(keys, electricPiano, chordNotes, { gain: 0.3, pan: -0.2 });
    mixer.play(keys, pad, padNotes, { gain: 0.16 });
    keys.duck(mixer.seconds(every(4, VERSE_1, OUTRO)), 0.35, 0.3).reverb(1.6, 0.25);

    mixer.play(mixer.bus(), bass, bassNotes, { gain: 0.55 });

    const top = mixer.bus();
    mixer.play(top, electricPiano, LEAD, { gain: 0.75, pan: 0.1 });
    top.echo(mixer.secondsPerBeat * 0.75, 0.3, 0.18).reverb(1.6, 0.25);
  },
};
