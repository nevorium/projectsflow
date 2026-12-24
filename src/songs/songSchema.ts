import { z } from 'zod';

export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;

/** Licences that let anyone share the song with the game. Non-commercial ones do not qualify. */
export const LICENSES = [
  'CC0-1.0',
  'Public-Domain',
  'CC-BY-3.0',
  'CC-BY-4.0',
  'CC-BY-SA-3.0',
  'CC-BY-SA-4.0',
] as const;

const file = (extensions: string) =>
  z.string().regex(new RegExp(`^[\\w-]+\\.(${extensions})$`), `must be a ${extensions} file name`);

/**
 * `songs/<id>/song.json`. Checked by `npm run songs:validate`; the game itself only imports the
 * type, so the validator is not shipped to players.
 */
export const songSchema = z.strictObject({
  title: z.string().min(1),
  artist: z.string().min(1),
  bpm: z.number().min(40).max(300),
  /** Seconds from the start of the audio file to the first beat of bar 1. */
  offset: z.number(),
  /** Seconds into the audio where the menu preview starts. */
  previewStart: z.number().min(0),
  audio: file('mp3|ogg|m4a|flac|wav'),
  license: z.enum(LICENSES),
  /** Where the recording came from: a URL, or a path in this repository. */
  source: z.string().min(1),
  /** Credit line shown in the game. */
  attribution: z.string().min(1),
  charts: z
    .array(
      z.strictObject({
        difficulty: z.enum(DIFFICULTIES),
        file: file('chart'),
        charter: z.string().min(1),
      }),
    )
    .min(1)
    .refine(
      (charts) => new Set(charts.map((chart) => chart.difficulty)).size === charts.length,
      'each difficulty can appear only once',
    ),
});

export type SongData = z.infer<typeof songSchema>;
export type Difficulty = (typeof DIFFICULTIES)[number];
