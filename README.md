# Jepit

_Jepit_ is Indonesian for "pinch". It is a rhythm game for the browser: tiles come down four lanes, and
you hit them by pinching your thumb against a finger in front of a webcam.

![The note track, with tiles arriving in four coloured lanes](docs/screenshot.png)

Play with one hand, two hands or the keyboard:

| Tile      | One hand | Two hands    | Keyboard |
| --------- | -------- | ------------ | -------- |
| 1, yellow | Index    | Left middle  | `D`      |
| 2, red    | Middle   | Left index   | `F`      |
| 3, green  | Ring     | Right index  | `J`      |
| 4, blue   | Pinky    | Right middle | `K`      |

The fingers can be changed in **Setup**. Two hands come with three layouts, and you can also pick a
tile for every finger, or switch it off:

- **Split:** two tiles per hand, as in the table. The hands never compete for a tile.
- **Mirror:** both hands play all four tiles, and a finger hits the same tile on either hand.
- **Parallel:** both hands play all four tiles, in the order the fingers appear on screen.

Hand tracking runs on your own device. Video is never uploaded.

After a song played with your hands, the camera takes a photo and puts it on a card with your grade
and combo. Save it or share it; the game itself never sends it anywhere.

## Run it

Needs [Node.js](https://nodejs.org) 22.18 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:5173. Browsers only allow the camera on `localhost` or `https`.

First time playing with your hands? Open **Setup**, check that each finger lights up, then press
**Calibrate**. Every camera has a different delay, and calibration is what makes the timing fair.

## Scripts

| Command                        | What it does                                               |
| ------------------------------ | ---------------------------------------------------------- |
| `npm run dev`                  | Development server                                         |
| `npm run check`                | Everything CI runs: lint, types, tests, song checks, build |
| `npm run format`               | Fix formatting and import order                            |
| `npm run songs:new <id> <bpm>` | Start a new song folder                                    |
| `npm run songs:validate`       | Check every song and chart                                 |
| `npm run songs:render`         | Rebuild the audio of the built-in songs (needs ffmpeg)     |

`npm run build` writes a static site to `dist/`. It uses relative URLs, so any static host with
https works, including a sub-path such as GitHub Pages. `vercel.json` holds the settings for Vercel.

## Contribute

Songs are the easiest way in: a song is one folder and no code. See
[Adding a song](docs/ADDING_SONGS.md). For code, start with [CONTRIBUTING.md](CONTRIBUTING.md) and
[Architecture](docs/ARCHITECTURE.md).

## Licences

- Code: [MIT](LICENSE).
- Songs: each `songs/<id>/song.json` states its own licence and credit. The three built-in songs are
  CC0. Two are original; "In the Hall of the Mountain King" is by Edvard Grieg (public domain), in an
  arrangement made for this project.
- Hand tracking: [MediaPipe](https://github.com/google-ai-edge/mediapipe) and its hand landmark
  model, Apache 2.0.
- Fonts: Plus Jakarta Sans and Dela Gothic One, SIL Open Font License.
