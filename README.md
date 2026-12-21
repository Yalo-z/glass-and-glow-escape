# Glass & Glow — a neon sign workshop escape

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/Yalo-z/glass-and-glow-escape/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/Yalo-z/glass-and-glow-escape/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

Closing time in a neon sign workshop. The shutter is down, rain is
hitting the street outside, and every sign on the wall is pointing at
something. One room in a single frame, three locks, and a clue hiding
in plain sight: four neon signs — ROOM 7, 3RD AVE, 9 PM and a dead
green 5c COFFEE — with four numbered cables running over them in gold,
cyan, green and magenta.

## How to play

- **Lock 1 — fuse box dials.** Click the fuse box and turn each dial
  the way its sign points: ROOM 7 right, 3RD AVE down, 9 PM up. A
  brass key waits inside.
- **Lock 2 — glass cabinet.** Select the brass key in the inventory
  bar, then click the padlocked cabinet to take the fresh green tube.
- **Repair the dead sign.** Select the tube and click the cracked 5c
  sign. It blazes back to life — and now every sign has a number.
- **Lock 3 — shutter keypad.** Read the numbers in cable order
  (1 gold, 2 cyan, 3 green, 4 magenta) and type the four-digit code.
  The shutter rattles up into the rainy street.
- **Pull cord** (or **L**) kills the ceiling lights: neon-only mode,
  where the numbered cables pulse in order. **H** hint, **R** restart,
  **M** mute, **Esc** closes a panel, digits work on the keypad.

Hovering names every hotspot, the inventory bar shows what you carry
and what is selected, and the objective line always says which lock
you are on. Synthesized WebAudio clicks and chords, a screen-reader
status line, zero assets, zero network: open `game/index.html` in a
desktop browser and escape. `?shot=play|dial|keypad|win` shows
deterministic showcase states of the real game.

## Design notes

The whole puzzle is one observation made three times: the signs are
the combination. Their arrows open the fuse box, their missing colour
tells you which tube to fetch, and their numbers in cable order open
the shutter — so the room teaches its own solution in plain sight,
exactly as the brief asks. Glow is layered alpha strokes rather than
shadowBlur, so the screenshots and the live game render identically.
