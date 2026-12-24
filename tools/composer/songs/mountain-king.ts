import { chip, hat, kick, openHat, pizzicato, snare } from '../instruments.ts';
import { every, melody, midi, type Score } from '../score.ts';

const THEME = `
  B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 |
  B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2`;

const ANSWER = `
  F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5:1 | D5:.5 A#4:.5 D5:1 C#5:.5 A#4:.5 C#5:1 |
  F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5:1 | D5:.5 A#4:.5 D5:1 C#5:2`;

const THEME_BASS = 'B2 F#3 B2 F#3 | C#3 F3 C3 E3 | B2 F#3 B2 F#3 | D3 A2 D3 A2';
const ANSWER_BASS = 'F#2 C#3 F#2 C#3 | F#2 D3 F#2 C#3 | F#2 C#3 F#2 C#3 | F#2 D3 F#2 C#3';

const CODA = `
  B4:.5 B4:.5 -:1 B4:.5 B4:.5 -:1 | B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 |
  B4:.5 B4:.5 -:1 F#4:.5 F#4:.5 -:1 | B4:4`;

const PHRASE = 16;
const INTRO = 2 * 4;

/** Each line up lifts the energy: pizzicato alone, then chip lead, then octave doubling. */
const SECTIONS = [
  { lead: THEME, bass: THEME_BASS, octave: 0, drums: 0 },
  { lead: THEME, bass: THEME_BASS, octave: 0, drums: 1 },
  { lead: ANSWER, bass: ANSWER_BASS, octave: 0, drums: 1 },
  { lead: ANSWER, bass: ANSWER_BASS, octave: 0, drums: 1 },
  { lead: THEME, bass: THEME_BASS, octave: 12, drums: 2 },
  { lead: THEME, bass: THEME_BASS, octave: 12, drums: 2 },
  { lead: ANSWER, bass: ANSWER_BASS, octave: 12, drums: 2 },
  { lead: ANSWER, bass: ANSWER_BASS, octave: 12, drums: 2 },
  { lead: THEME, bass: THEME_BASS, octave: 12, drums: 3 },
];

const CODA_START = INTRO + SECTIONS.length * PHRASE;
const END = CODA_START + 16;

/** Edvard Grieg, "In the Hall of the Mountain King" (1875). Public domain; arrangement original. */
export const mountainKing: Score = {
  id: 'mountain-king',
  bpm: 138,
  beats: END,
  tail: 2,
  play(mixer) {
    const drums = mixer.bus();
    mixer.hit(drums, hat, every(1, 0, INTRO), { gain: 0.5 });
    mixer.hit(drums, kick, [0, 4], { gain: 0.8 });

    const strings = mixer.bus();
    const chips = mixer.bus();
    mixer.play(strings, pizzicato, melody(0, 'B2 F#3 B2 F#3 | B2 F#3 B2 F#3'), { gain: 0.8 });

    SECTIONS.forEach(({ lead, bass, octave, drums: energy }, i) => {
      const from = INTRO + i * PHRASE;
      const to = from + PHRASE;
      const notes = melody(from, lead, octave);
      mixer.play(strings, pizzicato, melody(from, bass), { gain: 0.8, pan: -0.2 });
      mixer.play(strings, pizzicato, notes, { gain: energy < 2 ? 0.9 : 0.5, pan: 0.2 });
      if (energy >= 1) mixer.play(chips, chip(0.25), notes, { gain: 0.42 });
      if (energy >= 2) {
        const below = notes.map((note) => ({ ...note, midi: note.midi - 12 }));
        mixer.play(chips, chip(0.5), below, { gain: 0.28, pan: 0.3 });
        mixer.play(chips, chip(0.5), melody(from, bass), { gain: 0.4, pan: -0.2 });
      }
      if (energy >= 1) {
        mixer.hit(drums, kick, every(2, from, to), { gain: 0.95 });
        mixer.hit(drums, snare, every(2, from, to, 1), { gain: 0.6 });
        mixer.hit(drums, hat, every(0.5, from, to), { gain: 0.3, pan: 0.3 });
      }
      if (energy >= 2) mixer.hit(drums, openHat, every(1, from, to, 0.5), { gain: 0.25 });
      if (energy >= 3) mixer.hit(drums, kick, every(2, from, to, 1), { gain: 0.8 });
    });

    const coda = melody(CODA_START, CODA, 12);
    mixer.play(chips, chip(0.25), coda, { gain: 0.45 });
    mixer.play(
      chips,
      chip(0.5),
      coda.map((n) => ({ ...n, midi: n.midi - 24 })),
      { gain: 0.45 },
    );
    for (const note of ['B2', 'D3', 'F#3']) {
      mixer.play(chips, chip(0.5), [{ beat: END - 4, length: 4, midi: midi(note) }], { gain: 0.3 });
    }
    const hits = [0, 0.5, 2, 2.5, 8, 8.5, 10, 10.5, 12].map((beat) => CODA_START + beat);
    mixer.hit(drums, kick, hits, { gain: 1 });
    mixer.hit(drums, snare, [...hits, ...every(0.5, CODA_START + 6, CODA_START + 8)], {
      gain: 0.55,
    });

    drums.reverb(0.5, 0.1);
    strings.reverb(1.4, 0.25);
    chips.echo(mixer.secondsPerBeat / 2, 0.25, 0.12).reverb(1, 0.12);
  },
};
