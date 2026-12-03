# Nova Arcade

A fast, good-looking browser game site. Every game is made for it, runs fully in the browser, and needs no build step, no install and no account.

![Arcade screenshot](assets/arcade.png)

## Games

| Game | Type | Controls |
|---|---|---|
| **Redline Highway** ![redline-highway](assets/thumbs/redline-highway.jpg)| 3D highway traffic racer (three.js): realistic or neon look, one-way or two-way traffic, optional pedestrians and bikers, optional police pursuit, nitro, crash physics | WASD, Shift/Space nitro, C switch camera (wide, close, bonnet) |
| **Orbit Hop** ![orbit-hop](assets/thumbs/orbit-hop.jpg)| Slingshot from planet to planet | Tap / Space |
| **Void Swarm** ![void-swarm](assets/thumbs/void-swarm.jpg)| Wave survival shooter with level-up upgrades | WASD / drag |
| **Neon Drift** ![neon-drift](assets/thumbs/neon-drift.jpg)| 3D synthwave highway dodger (three.js) | ← → / tap the left or right side |
| **Skyline Stack** ![skyline-stack](assets/thumbs/skyline-stack.jpg)| 3D timing tower builder (three.js) | Tap / Space |
| **Block Blitz** ![block-blitz](assets/thumbs/block-blitz.jpg)| 8×8 drag-and-drop block puzzle with combos | Drag & drop |
| **Gravity Flip** ![gravity-flip](assets/thumbs/gravity-flip.jpg)| One-button gravity runner | Tap / Space |
| **Pulse Breaker** ![pulse-breaker](assets/thumbs/pulse-breaker.jpg)| Brick breaker with power-ups and endless levels | Mouse / ← → |
| **Glow Serpent** ![glow-serpent](assets/thumbs/glow-serpent.jpg)| Neon snake with golden bonus orbs | Arrows / swipe |



All games have best scores (saved in the browser), sound effects, pause (`P`), mute (`M`), fullscreen (`F`) and touch controls.

## Run it

It's a static site. Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

### Host it free on GitHub Pages
Repo **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`. Three.js is bundled in `vendor/`, so games load without any outside CDN. Only the fonts come from Google Fonts, and the site falls back to system fonts if those are blocked.

## Project layout

```
index.html            arcade homepage
assets/games.js       game catalogue (title, tags, colour, description)
assets/portal.*       homepage styles and logic
assets/thumbs/        game thumbnails (made by tools/thumbs.js)
shared/arcade.js      shared runtime: HUD, menus, scores, synth sounds, particles
shared/game.css       shared game UI styles
games/<id>/           one folder per game (index.html + game.js)
vendor/three.min.js   three.js r159 (MIT)
```

## Working on this project

Read the [build guide](docs/GUIDE.md) before you start. It covers the project's ground rules, the shared code every game uses, how the 3D, crash physics and police chase in Redline Highway work, how to test, and what "finished" means here.

The smoke test loads and plays every page and fails on any error. It needs Playwright installed globally (`npm install -g playwright && npx playwright install chromium`):

```bash
NODE_PATH=$(npm root -g) node tools/check.js
```

## Adding a game

1. Create `games/my-game/index.html` + `game.js`. Copy one of the 2D games as a starting point.
2. In `game.js`, call `Arcade.shell({ id, title, howto, onStart })`. This gives you the HUD, the start and game-over screens, pause and best scores. Use `S.setScore()` / `S.addScore()` and `S.gameOver()`.
3. Add an entry to `assets/games.js`.
4. Optional: add a plan to `tools/thumbs.js` and run it (with the site served on :8765) to screenshot a thumbnail.
5. Run `tools/check.js`. See the [build guide](docs/GUIDE.md) for a full template and checklist.
