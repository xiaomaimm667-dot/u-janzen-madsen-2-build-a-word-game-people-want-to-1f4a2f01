# u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/xiaomaimm667-dot/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/xiaomaimm667-dot/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Backwords!

A word game in reverse, played in a desktop browser from its own static
files — no install, no network. Every word arrives spelled **backwards**:
read it in reverse and type it forwards before the ink runs out.

- The ink bottle is the clock: 75 seconds to open, solved words pour ink
  back, a wrong key spills a second and ends your streak.
- Streaks raise the score multiplier from ×1 to ×5, and every 6th word is
  **golden** — double points and +4 seconds of ink.
- Words grow longer as you crack more of them (4 letters up to 10), drawn
  from a 705-word list of the most familiar English words of each length,
  so the challenge is the backwards reading, never the vocabulary.
- A full round ends on its own with a results card: score, words cracked,
  golden words, best streak, longest word, accuracy and a rank, from Ink
  Dabbler to Backwords Master.

Type A–Z to answer, P pauses, Enter or a click starts and restarts. The
look is ink on notebook paper; sound is a few generated beeps, so the game
ships no audio files. Original idea, art, words and names.

## Run it

```sh
node serve.ts
```

then open http://localhost:8080.

To hand it in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` there
with the vendored make.fun library (`vendor/makefun-game.ts`, copied from
the competition kit unchanged).

## Screenshots

The three files in `screenshots/` are real renders of the game's own code
(the `?shot=start|play|end&seed=1` scenes): the title with its how-to-play
panel and worked example, a round in progress just after a word cracks,
and the results card after a full simulated round.

Licence: MIT (see `LICENSE`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=eager-puffin-56-5735&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
