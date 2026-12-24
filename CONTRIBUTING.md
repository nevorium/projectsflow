# Contributing

Thanks for helping. Songs, charts, bug reports and code are all welcome, in English or Indonesian.

- **Songs and charts:** follow [Adding a song](docs/ADDING_SONGS.md). No coding needed.
- **Tracking problems:** say which browser, device and camera you use, and what Setup shows when you
  pinch each finger.
- **Code:** read [Architecture](docs/ARCHITECTURE.md) first. For anything large, open an issue before
  you start so nobody does the work twice.

## Before you open a pull request

```sh
npm run format
npm run check
```

CI runs the same `check`. A few habits keep the code easy to change:

- Rules of the game go in `src/core`, with a test. That folder must not import React, touch the DOM,
  or import from other folders.
- One pull request, one change.
- Comments explain why, not what.
- Add a dependency only when writing it yourself would clearly be worse.
