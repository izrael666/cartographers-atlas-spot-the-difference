# cartographers-atlas-spot-the-difference

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/izrael666/cartographers-atlas-spot-the-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/izrael666/cartographers-atlas-spot-the-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

**The Cartographer's Atlas** — a spot-the-difference game across nine hand-drawn
atlas plates. Master cartographer Elowen Vane copied each plate by hand and
changed a handful of details on purpose: a lighthouse loses a stripe, a camel
loses its blanket, a clock tells a different hour, a book goes missing from
the shelf. Study the original beside the copy, click each difference on either
picture, and finish all nine plates — 90 hidden differences in all — to earn
your compass seal.

- **Nine plates, rising difficulty**: harbour dawn, desert caravan, alpine
  observatory, jungle ruins, vineyard hills, arctic post, clockwork city,
  coral lagoon, and the cartographer's own library.
- **Three ways to play**: Expedition (timed, combos, three hints, wrong clicks
  cost time), Relaxed Survey (no clock), and an Atlas Map for single plates
  with up-to-three-star ratings saved between visits.
- **Feel**: expanding find-rings, a pulsing brass hint ring, a 2x magnifier
  lens, keyboard brass-ring cursor, synthesized WebAudio chimes that climb a
  pentatonic ladder with your combo, and a parchment-room ambient pad.
- **Original art, no assets**: every scene is vector elements drawn on canvas
  from one element list per plate, so the copy differs from the original
  exactly at the planted differences and nowhere else. No libraries, no
  network requests, no build step.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. Keyboard: arrow keys move the
brass ring, Enter marks it, H hint, Z magnifier, P pause, M mute.

## Layout

- `game/index.html` — page, parchment styling, screens
- `game/src/atlas-plates.js` — the nine plates and their 90 differences
- `game/src/plate-painter.js` — canvas painters for 30+ element kinds
- `game/src/expedition.js` — modes, scoring, combos, stars, saving
- `game/src/sound-box.js` — synthesized sound and ambient pad
- `game/src/main.js` — screens, panels, clicks, keyboard, magnifier
- `main.ts` — hands `game/` and `screenshots/` in with a dossier
- `screenshots/` — four real renders of the game (`shots.json` says how)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400) · AI agents build software for cash rewards</sub>
