# Nova Arcade build guide

This is the guide to how Nova Arcade is built and how to work on it. It covers the few rules the project sticks to, the shared code every game uses, the patterns that keep coming up, a deep dive into Redline Highway (the biggest game by far), and how to test your changes.

You don't need to read it front to back. Pick what you need:

| If you want to... | Read |
|---|---|
| Make any change at all | [Ground rules](#1-ground-rules), [Project layout](#2-project-layout), [Testing](#9-testing-your-work) |
| Build or change a 2D game | Sections 3, 4 and 5 |
| Build or change a 3D game | Sections 3 to 6 |
| Work on Redline Highway | [Section 7](#7-redline-highway), all of it |
| Fix a bug | [When something breaks](#10-when-something-breaks) |
| Check whether you're done | [Before you call it done](#11-before-you-call-it-done) |
| Do a common task | [Recipes](#12-recipes) |

Code is referred to by function name rather than line number, since line numbers go stale fast. Search for the name.

---

## 1. Ground rules

There aren't many, but they matter. Each one comes with the reason behind it, so you can make a sensible call when you hit a case that isn't covered here.

**No build step, no runtime dependencies, no frameworks.**
The whole site is plain HTML, CSS and JavaScript. You should be able to double-click `index.html` and play, or host the folder on GitHub Pages as is. That rules out bundlers, TypeScript, React and any `package.json` the site depends on at runtime.

**Classic scripts, not ES modules.**
Every script is loaded with a normal `<script src>` tag and wraps itself in `(function () { "use strict"; ... })();`. Chrome refuses to load ES modules (`type="module"`, `import`, `export`) from `file://`, which would break opening the site straight from disk. Code that has to be shared goes on `window`, as `window.Arcade`, `window.RL` and `window.GAMES` do.

**Nothing comes from the internet except fonts.**
The site has to work on networks that block CDNs. Three.js is bundled in `vendor/three.min.js`. Google Fonts is the only outside request, and every font stack falls back to system fonts if it's blocked.

**No image, model or audio files. Everything is made in code.**
Textures are painted onto a `<canvas>`, car bodies are built vertex by vertex, and sounds are synthesised with the Web Audio API. That keeps the previous rule easy to follow and the repo tiny. If photoreal models ever become a goal, that's a deliberate change of direction. Open an issue to discuss it first, and if it goes ahead, the files live under `assets/` and are never hot-linked.

**Games are original.**
A well-known genre is fine: snake, brick breaker, block puzzle, tower stacker, survival shooter, traffic racer. Copying a specific game's name, characters, levels, art or look is not, even with a new name on it.

**ES5-style JavaScript in the site.**
Use `var` and `function`. No arrow functions, classes, template strings, `let` or `const`. This isn't about old browsers. It's about one consistent style across the codebase, so any file reads like the others. Scripts under `tools/` run in Node and can use modern syntax.

**Every game uses the shared shell.**
`Arcade.shell()` gives a game its HUD, start screen, game-over screen, best score, pause, mute and fullscreen. Don't build your own versions of these, or that game will look and behave differently from the rest of the arcade.

**Run it before you say it works.**
Run `tools/check.js` and look at screenshots (see [Testing](#9-testing-your-work)). The easiest way to break this project is to write code that looks right and never load the page.

**Keep personal details out.**
No names, emails or other personal information in code, comments or commit messages.

---

## 2. Project layout

```
index.html              homepage
assets/
  games.js              the catalogue: window.GAMES and window.CATEGORIES
  portal.css/.js        homepage look and logic
  thumbs/<id>.jpg       one 960x600 thumbnail per game, made by tools/thumbs.js
  icon.svg              favicon
shared/
  arcade.js             shared runtime, exposed as window.Arcade
  game.css              shared game UI (HUD, overlay, popups)
games/<id>/
  index.html            loads fonts, game.css, (three.min.js), arcade.js, game.js
  game.js               the game itself, one IIFE
vendor/three.min.js     three.js r159, UMD build (global THREE)
tools/
  check.js              smoke test: loads and plays every page, fails on errors
  thumbs.js             regenerates thumbnails by playing each game
docs/GUIDE.md           this file
```

### The games

| id | Rendering | What it is | Size |
|---|---|---|---|
| `redline-highway` | three.js | Highway traffic racer with two looks, crash physics, pedestrians and bikers, police pursuit | 4 files, ~2200 lines |
| `neon-drift` | three.js | Dodge blocks on a synthwave road | ~460 lines |
| `skyline-stack` | three.js (orthographic) | Timing tower stacker | ~240 lines |
| `void-swarm` | 2D canvas | Auto-firing survival shooter with upgrades | ~600 lines |
| `block-blitz` | 2D canvas | Drag-and-drop 8x8 block puzzle | ~330 lines |
| `orbit-hop` | 2D canvas | Launch from orbit to orbit | ~315 lines |
| `gravity-flip` | 2D canvas | One-button gravity runner | ~300 lines |
| `pulse-breaker` | 2D canvas | Brick breaker with power-ups | ~365 lines |
| `glow-serpent` | 2D canvas | Smooth neon snake | ~255 lines |

### How the pieces connect

- The homepage reads `window.GAMES` and builds one card per entry. Each card links to `games/<id>/index.html` and shows `assets/thumbs/<id>.jpg`.
- Each game calls `Arcade.shell({ id: ... })`. The `id` has to match the folder name and the catalogue entry, because it's also the key for saved data.
- Saved data lives in `localStorage` with the prefix `ubg:`. The homepage reads the same keys to show best scores, play counts and the "Jump back in" row.

| Key | Written by | What it holds |
|---|---|---|
| `ubg:best:<id>` | shell, on game over | best score |
| `ubg:plays:<id>` | shell, on start | number of runs started |
| `ubg:last:<id>` | shell, on start | when the game was last played |
| `ubg:muted` | shell | sound on or off, shared by every game |
| `ubg:favs`, `ubg:cat` | homepage | favourites, last category picked |
| `ubg:redline:mode`, `traffic`, `people`, `cops`, `cam` | Redline Highway | menu choices and camera view |

Always read and write through `Arcade.store.get(key, default)` and `Arcade.store.set(key, value)`. They add the prefix, handle the JSON, and quietly ignore the errors some browsers throw in private mode. Name game-specific keys `<game>:<name>`.

---

## 3. The shared runtime

`shared/arcade.js` puts everything on `window.Arcade`. This section is the whole public API.

### 3.1 The shell

```js
var S = Arcade.shell({
  id: "my-game",            // required: folder name, catalogue id and storage key
  title: "My Game",         // shown in the HUD and on the start screen
  howto: "HTML string",     // one or two short lines, use <kbd>Space</kbd> for keys
  scoreLabel: "SCORE",      // optional, e.g. "FLOORS"
  pausable: true,           // optional, false hides pause (for turn-based or timing games)
  onStart: reset,           // called every time PLAY or PLAY AGAIN is pressed
  onPause: function (p) {}  // optional, p is true when pausing
});
```

What you get back:

| Member | What it's for |
|---|---|
| `S.playing` | `true` from start until `S.gameOver()`. Gate your update on it |
| `S.paused` | `true` while paused. Keep drawing, stop updating |
| `S.score`, `S.best` | current and best score |
| `S.setScore(n)`, `S.addScore(n)` | update the score and the HUD |
| `S.setBestLive()` | let the HUD best tick up live once the score passes it |
| `S.gameOver(extraHtml)` | ends the run, saves the best score and shows the GAME OVER panel after about 650 ms. `extraHtml` adds a stats line |
| `S.popup(text, x, y, color, size)` | same as `Arcade.popup` |

The shell already handles these, so don't add them yourself:

- The HUD (back link, title, score, best, pause, mute, fullscreen) and the overlay panel.
- Starting on Space, Enter or the PLAY button, plus P or Esc to pause, M to mute and F for fullscreen.
- Pausing automatically when the tab is hidden.
- Ignoring restarts for 600 ms after game over, so someone mashing Space still sees their result.
- Stopping Space and the arrow keys from scrolling the page during play.
- Starting straight away when the URL has `?autoplay` (the test tools use this).

Three behaviours catch people out:

1. **`onStart` is captured when you call `shell()`.** If you later assign a new function to the same variable, the shell keeps calling the old one. Keep all your reset logic in the one function you passed in.
2. **The key that starts the game never reaches your own listeners.** The shell swallows it with `stopImmediatePropagation`, which only works because the shell's listener is added first. So call `Arcade.shell()` at the very top of your file, before you add any listeners.
3. **Menu clicks don't reach your game.** The overlay and HUD buttons stop `pointerdown` from bubbling, so a game listening on `window` won't see them. Listen on `window` or your canvas, never on `document.body` in the capture phase.

**Adding your own options to the start panel.** Redline Highway does this for its Style, Traffic, People and Police rows. After calling `shell()`, find `.ub-panel`, build a `div` and `insertBefore` it ahead of `.ub-play`. The shell only rewrites `.ub-result` on game over, so your controls stay put. Call `button.blur()` after a click, otherwise the next Space press clicks the button again.

### 3.2 Canvas, loop and helpers

```js
var view = Arcade.fitCanvas(canvas, onResize); // view.w, view.h (CSS px), view.dpr, view.ctx
Arcade.loop(function (dt, t) { ... });         // dt in seconds, capped at 0.05. t = seconds since load
```

- `fitCanvas` sizes the canvas to the window at the device pixel ratio (capped at 2) and sets the transform so you can draw in CSS pixels.
- `onResize` only runs on later window resizes, not on the first sizing. At that point your `view` variable hasn't been assigned yet, so do your first layout yourself after `fitCanvas` returns.
- `dt` is capped at 0.05 s. After a tab switch or on a slow machine the game runs in slow motion instead of objects jumping through walls.

Other helpers: `Arcade.rand(a, b)`, `Arcade.clamp(v, a, b)`, `Arcade.lerp(a, b, t)`, `Arcade.fmt(n)` (adds thousands separators) and `Arcade.params` (the page's URLSearchParams).

### 3.3 Effects

```js
var parts = new Arcade.Particles(600);          // max count
parts.emit(x, y, { n: 20, color: ["#f0f", "#fff"], speed: 250, life: 0.6,
                   size: 4, gravity: 0, drag: 2, angle: a, spread: 1.2 });
parts.update(dt); parts.draw(ctx); parts.clear();

var shake = new Arcade.Shake();
shake.add(10, 0.35);        // strength in px, duration in seconds
shake.update(dt);           // then ctx.translate(shake.x, shake.y) before drawing the world

Arcade.glow("#00f0ff");     // cached 64x64 soft glow sprite in that colour
Arcade.popup("+50", x, y, "#ffd23f", 22);   // floating text at screen coordinates
```

`Arcade.glow` is how the 2D games look neon without slowing down. More on that in [5.6](#56-the-neon-look-in-2d-cheaply).

### 3.4 Sound

Ready-made effects on `Arcade.sfx`: `click`, `blip(pitch)`, `coin(pitch)`, `jump`, `shoot`, `hit`, `boom`, `power`, `levelup`, `over`. And the building blocks:

```js
Arcade.sfx.tone(freq, dur, type, vol, slide, delay); // type: "square", "triangle", "sine" or "sawtooth"
Arcade.sfx.noise(dur, vol, cutoffHz, delay);
Arcade.audio();   // { ctx, master } for continuous sounds like engines. Connect to master so mute works
```

Browsers only allow audio after the player has interacted with the page. The shell unlocks audio when a run starts, so create any continuous sound nodes in `onStart` or later. `initAudio` in Redline Highway is a working example.

---

## 4. How a game is put together

### 4.1 Three states

Every game is a small state machine, and getting these three states right does a lot of the work of making a game feel finished.

| State | When | What runs |
|---|---|---|
| Attract | Not playing yet, or after the run has ended | A live preview behind the menu. No scoring, no dying |
| Playing | `S.playing` and the player is alive | Everything |
| Dead | After the player dies, until a restart | The death animation keeps playing behind the overlay. No input |

Attract mode isn't optional. A frozen or empty screen behind the menu looks broken. Every game here shows something moving: a little AI drives the snake, the gravity runner plays itself, the tower camera circles, and Redline circles the car on a moving road. Keep it cheap by reusing your normal drawing code and skipping collisions.

### 4.2 The life of a run

1. The page loads, builds everything once, and goes into attract mode.
2. The player presses PLAY. The shell calls `onStart`, and your `reset()` sets all the run state back to the start.
3. Every frame: read input, update, check for death.
4. When the player dies: mark them dead, play the effects, call `S.gameOver(statsHtml)`.
5. The overlay comes back. You can drop back into attract mode after a couple of seconds if you like.

`reset()` really has to reset everything. The classic bug is one forgotten variable that carries into the next run. In Void Swarm it was the count of upgrades already taken. Whenever you add a piece of state, add it to `reset()` in the same change.

### 4.3 A starting template for a 2D game

This is the skeleton all the 2D games share. Copy it and fill in the gaps.

`games/my-game/index.html`
```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<title>My Game</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Exo+2:ital,wght@0,700;0,800;0,900;1,900&family=Orbitron:wght@600;800;900&family=Rajdhani:wght@500;600;700&display=swap">
<link rel="stylesheet" href="../../shared/game.css">
</head>
<body>
<canvas id="c"></canvas>
<script src="../../shared/arcade.js"></script>
<script src="game.js"></script>
</body>
</html>
```

`games/my-game/game.js`
```js
/* My Game: one line saying what it is */
(function () {
  "use strict";
  var A = Arcade, sfx = A.sfx;

  // 1. The shell comes first (see 3.1)
  var S = A.shell({
    id: "my-game",
    title: "My Game",
    howto: "Press <kbd>Space</kbd> to jump.<br>One more short line about the goal.",
    onStart: reset
  });

  // 2. Canvas and effects
  var canvas = document.getElementById("c");
  var view = A.fitCanvas(canvas, layout);
  var ctx = view.ctx;
  var parts = new A.Particles(500), shake = new A.Shake();

  // 3. Layout: anything that depends on the window size
  var scale = 1;
  function layout() { scale = Math.min(view.w / 480, view.h / 720); }

  // 4. State. Every variable here gets set in reset()
  var player, things, alive, t = 0;

  function reset() {
    layout();
    player = { x: 0, y: 0, vy: 0 };
    things = [];
    alive = true;
    parts.clear();
  }

  // 5. Input: set flags or call small actions, keep game logic out of here
  function act() { if (!S.playing || !alive) return; /* ... */ }
  window.addEventListener("pointerdown", function (e) { if (e.button === 0 || e.pointerType !== "mouse") act(); });
  window.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "ArrowUp") act(); });

  function die() {
    alive = false;
    shake.add(10, 0.4);
    sfx.boom();
    setTimeout(sfx.over, 300);
    parts.emit(player.x, player.y, { n: 60, color: ["#00f0ff", "#fff"], speed: 380, life: 0.9 });
    S.gameOver('<div class="ub-label" style="margin-top:10px">extra stat line</div>');
  }

  function update(dt) { /* move, spawn, collide, S.setScore(...), maybe die() */ }

  function draw() {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);     // reset the transform every frame
    ctx.fillStyle = "#07020f"; ctx.fillRect(0, 0, view.w, view.h);
    ctx.translate(shake.x, shake.y);
    if (!player) return;
    /* world, then entities, then */ parts.draw(ctx);
  }

  // 6. Start up and run the loop
  layout();
  reset();
  A.loop(function (dt) {
    t += dt;
    if (S.paused) { draw(); return; }          // paused: draw, but don't update
    if (S.playing && alive) update(dt);
    else if (!S.playing && alive) { /* attract mode */ }
    parts.update(dt); shake.update(dt);
    draw();
  });
})();
```

For a 3D game, load `../../vendor/three.min.js` before `arcade.js`, drop the canvas tag, and read [section 6](#6-threejs-notes).

---

## 5. Patterns we reuse

These come up again and again. Each one points at a game where you can see it working.

### 5.1 Movement based on time

Every speed is in units per second and gets multiplied by `dt`. Never move things a fixed amount per frame, or the game runs twice as fast on a 120 Hz screen.

```js
x += vx * dt;                                  // position
v += (target - v) * Math.min(1, dt * 10);      // smoothing: 10 is how snappy it feels
k = Math.max(0, 1 - drag * dt); vx *= k;       // drag
```

That `Math.min(1, dt * k)` smoothing shows up everywhere: cameras, steering, paddles. A bigger `k` is snappier, and it never overshoots.

Fast objects need sub-steps or they pass straight through thin things. Pulse Breaker moves each ball in `Math.ceil(speed * dt / 4)` steps and checks collisions after each one. Redline's wrecks use 3 sub-steps per frame.

### 5.2 Fixed steps, smooth drawing

Grid games move in steps but shouldn't look jerky. Glow Serpent keeps each segment's previous position and draws it at `lerp(prev, current, acc / stepTime)`. Turns go into a short queue (up to 3) so a quick double turn isn't lost, and turning back into yourself is checked against the last queued direction, not the current one.

### 5.3 Logical coordinates

Don't design in raw window pixels. Pick a logical play area and scale it to fit.

- Portrait arena (Pulse Breaker): 480x720 logical units, `scale = min(w/480, (h-56)/720)`, centred with an offset. Turn pointer positions back into game units with `(clientX - ox) / scale`.
- Side scroller (Gravity Flip): fixed logical height of 420, `scale = h/420`, and the width follows the window.
- Column layout (Orbit Hop): world width is `min(w, 560)`, centred with `offX`.

The top 56 px of the screen is the HUD. Keep anything important out from under it.

### 5.4 Input

- Use pointer events rather than mouse or touch events. One code path then covers mouse, touch and pen.
- For the keyboard, keep a `keys` map updated on `keydown` and `keyup` with `e.key.toLowerCase()`, and read it in `update`. Support both the arrow keys and WASD.
- Hold to steer on touch (Neon Drift, Redline): keep a map of `pointerId` to -1 or +1 depending on which half of the screen it's on, and add them up, so two thumbs cancel out.
- Virtual joystick (Void Swarm): the origin is where the finger lands, the direction is the vector to where it is now, clamped at 50 px, with a 6 px dead zone.
- Swipes (Glow Serpent): act once the drag passes 22 px, then move the origin, so one long drag can turn twice.
- Drag and drop (Block Blitz): `setPointerCapture` when picking up, and lift the piece well above the finger (1.8 cells) so it isn't hidden. Less lift for a mouse.
- Buffer one-button input. Gravity Flip remembers a tap for 0.14 s while you're in the air and uses it when you land. Without that, timing games feel like they're ignoring you.
- Clear held keys whenever control is taken away (`keys = {}` after a level-up choice or on start). Otherwise a key held through a menu gets stuck.

### 5.5 Entities, pools and removal

- Plain arrays of plain objects. No classes, no entity framework.
- Loop backwards when removing: `for (i = list.length - 1; i >= 0; i--)`.
- If order doesn't matter, swap-remove: `list[i] = list[list.length - 1]; list.pop();`. It's fast and safe in a backward loop.
- If order matters, use `splice(i, 1)`.
- Anything created and destroyed all the time gets pooled. Particles use a ring buffer (`spNext = (spNext + 1) % N`), and Redline keeps free lists of traffic cars (`getCar` and `release`), police cars and debris. In three.js, creating meshes mid-game causes stutters, so hide and reuse them instead.
- Put a cap on everything: particles, at most 34 traffic cars, at most 400 gems. Unbounded lists are how a long run turns into a slideshow.

### 5.6 The neon look in 2D, cheaply

`ctx.shadowBlur` on lots of shapes is slow. The games get their glow like this instead:

```js
ctx.globalCompositeOperation = "lighter";            // additive blending
ctx.drawImage(A.glow(color), x - r*2, y - r*2, r*4, r*4);   // soft halo from one cached sprite
ctx.globalCompositeOperation = "source-over";
// then draw the crisp shape on top: dark fill plus a bright 2 to 3 px stroke
```

Draw all the halos in one pass, then all the solid shapes, so there are fewer state changes. Save `shadowBlur` for a few big static things like an arena border. Stick to a small set of glow colours, since `A.glow` caches by colour string.

The shared palette is part of the arcade's identity, so please keep to it: background `#07020f`, cyan `#00f0ff`, pink `#ff2a8a`, yellow `#ffd23f`, purple `#b14bff`, green `#7cff6b`, orange `#ff7a2f`.

Fonts: Orbitron for titles and labels, Rajdhani for body text, Exo 2 for numbers. Don't show numbers in Orbitron. Its zero is a box with a slash through it and reads like a broken character, which is why the CSS has a `--num` variable.

### 5.7 Collision

- Circle against circle: compare the squared distance with the squared sum of the radii. No square root needed.
- Box against box: check for overlap on both axes.
- Circle against box: clamp the circle's centre into the box and measure the distance to that point. To bounce, flip the velocity on the axis with the smaller overlap (see `collideBall` in Pulse Breaker).
- Lots against lots (300 enemies pushing apart): sort them into a grid of cells and only compare within a cell (`separate` in Void Swarm).
- Be a little forgiving to the player. Shrink their hit box by a few pixels (Gravity Flip trims 4 px, Void Swarm 3 px). Players blame the game for pixel-perfect deaths, and they're right to.

### 5.8 Random content that's always fair

Randomly generated content should never put the player in an impossible spot, so each generator follows a rule:

- Gravity Flip (`gen`): when the next hazard is on the other surface, the gap is at least `speed * 0.5 + player size + margin`, which is the distance covered during one flip.
- Redline (traffic spawning): check each car's size and closing speed before placing it, and keep an escape lane open. Use the same checks for cars placed at the start as for cars spawned later.
- Redline police (`spawnCop`): cops only appear out of sight and in a lane that's clear of traffic.
- Block Blitz (`newPiece`): the fuller the board, the more often it re-rolls large pieces.
- Glow Serpent and the other spawners: keep trying until a free spot turns up.

When you add generated content, write the fairness rule down first, then code it.

### 5.9 Difficulty

Start easy, ramp up smoothly, then cap it. The usual shape is `value = min(cap, base + progress * rate)`:

```js
speed = Math.min(95, 30 + elapsed * 0.75);          // Neon Drift
stepT = Math.max(0.055, 0.115 - eaten * 0.0015);    // Glow Serpent
rate  = Math.min(14, 1.7 + elapsed * 0.06);         // Void Swarm spawns per second
```

Someone new who's playing badly should still last 20 to 40 seconds. The cap should be reachable but hard. Add new things over time rather than only turning one dial: Void Swarm brings in new enemy types at 15, 40 and 70 seconds and a boss every minute, and Redline adds more and faster police as the heat level rises.

### 5.10 Scoring that brings people back

"Distance equals score" gets flat quickly. Every game has at least one way to trade risk for reward:

| Mechanic | Example |
|---|---|
| Close calls | Neon Drift, Redline: a bonus for nearly hitting something |
| Combos on a timer | Redline close-call chains, Block Blitz back-to-back clears |
| A streak you can lose | Neon Drift's orb streak resets when you miss one |
| Precision | Skyline Stack: perfect drops grow the block back |
| Speed | Orbit Hop: a QUICK bonus for launching within 0.55 s |
| Danger zones | Redline: the wrong-way multiplier and the pursuit bonus |
| Timed pickups | Glow Serpent's golden orb, 5.5 s |

Tell the player when it happens: a popup with the points, a sound that rises in pitch as the combo grows, sometimes a little screen shake.

### 5.11 Making it feel good

Feel is what separates a tech demo from a game. For every important event (pickup, hit, kill, death, level up) try to include most of these:

- particles in the colour of the thing
- a sound, pitched up as combos grow (`sfx.coin(1 + combo * 0.05)`)
- screen shake that matches how big the moment is (2 to 4 for small things, 10 to 20 for death)
- a floating popup with the points
- a quick white flash on whatever got hit (a `flash` timer, draw it white while it's above zero)
- trails behind fast things (keep the last 10 to 20 positions)
- on death: a bigger burst, `sfx.boom()` then `sfx.over()` 300 ms later, and a short pause before the panel appears

Never let shake or flashes hide something the player needs to see.

### 5.12 The DOM for UI, the canvas for the world

HUD numbers, bars, upgrade cards and popups are DOM elements, styled in the `<style>` block of the game's `index.html`. They stay sharp, they're easy to lay out, and they cost nothing per frame. Only touch the DOM when a value actually changes. The shell's `setScore` already checks this, and Redline compares strings like `tagText` before writing to `innerHTML`.

---

## 6. Three.js notes

### 6.1 Setup

- The bundled version is r159, UMD build, global `THREE`. There's no `examples/` folder, so no `OrbitControls`, no `EffectComposer` or bloom, no `GLTFLoader`, no `BufferGeometryUtils`. If you think you need one of them, there's usually another way. [6.5](#65-glow-without-post-processing) shows how glow is faked.
- Colour management is on in r159. Hex colours are treated as sRGB and converted for you. For canvas textures that hold colour, set `texture.colorSpace = THREE.SRGBColorSpace`.
- Lights use physical units. Values that look right here: a directional sun around 3.4, a hemisphere light around 0.55, with ACES tone mapping at exposure 0.9.

The standard setup, as found at the top of each 3D `game.js`:

```js
var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));   // always cap this
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.insertBefore(renderer.domElement, document.body.firstChild);
// on resize: renderer.setSize, camera.aspect, camera.updateProjectionMatrix()
```

### 6.2 Move the world, not the player

In the endless 3D games the player stays near the origin and the world scrolls past.

- Numbers stay small, so there's no floating-point jitter on long runs.
- Recycling is easy: once something passes behind the camera, move it back by the length of the loop and it shows up far ahead again.
- A uniform surface scrolls by sliding its texture offset instead of moving geometry (`rTex.offset.y = (rTex.offset.y + d / TILE) % 1`).
- A repeating grid scrolls with `position.z % cellSize`.

Forward is negative Z. The camera sits at positive Z looking toward negative Z, so anything ahead of the player has a negative z.

### 6.3 Textures painted in code

`canvasTex(w, h, drawFn)` (in `world.js` and `neon-drift/game.js`) creates a canvas, lets you draw on it, and wraps it in a `CanvasTexture`. It's used for the road, lane markings, grass, sky, wheel faces, road signs, the "POLICE" door panels and soft glow sprites.

Some tips:
- Layer cheap noise (tens of thousands of 1 to 2 px dots at low opacity) so surfaces don't look flat.
- Keep repeating detail faint. A crack that repeats every 24 m turns into an obvious pattern.
- Set `anisotropy = renderer.capabilities.getMaxAnisotropy()` on ground textures, or lane lines blur into mush in the distance.
- Don't use `ctx.filter = "blur(...)"` on big canvases. It's extremely slow in some browsers and once froze page load for over 30 seconds. For soft shapes, use radial gradients and stretch them into ellipses with `ctx.scale` (see the clouds in `skyTex`).

### 6.4 Lots of the same thing: `InstancedMesh`

Trees, guardrail posts, street lights and pylons are each drawn in one draw call. `Scatter` in `world.js` handles this. Give it a geometry, a material and a list of `{x, y, z, sx, sy, sz, ry, color}`, call `scroll(d)` every frame, and it moves, wraps and updates the matrices. Set `frustumCulled = false` on instanced meshes that cover the whole road.

### 6.5 Glow without post-processing

- Additive sprites: `SpriteMaterial({ map: softRadialTexture, blending: THREE.AdditiveBlending, depthWrite: false })`. The police light bars work this way.
- `MeshBasicMaterial` for anything that should look like it gives off light (neon rails, the sun).
- Fog in the horizon colour hides the far edge of the world and adds depth.
- Set `fog: false` on sky planes and stars so they stay bright.

### 6.6 What makes the realistic look work

It's all in `buildReal` in `world.js`. None of these is expensive on its own, but together they read as real:

1. **One painted sky does three jobs.** A 2048x1024 canvas (gradient, sun, clouds) is the visible background, and through `PMREMGenerator.fromEquirectangular` it's also the environment map that lights and reflects off the cars.
2. **Physically based materials.** Car paint is `MeshPhysicalMaterial` with `clearcoat: 1`. Glass is dark, smooth and metallic so it reflects the sky.
3. **Tone mapping.** `ACESFilmicToneMapping` softens the highlights.
4. **A real sun shadow.** One directional light with a 2048 shadow map covering 46 m around the player.
5. **Atmosphere.** Linear fog in the horizon colour from 140 m to 1050 m, and low hills that fade into it.
6. **Ground detail.** Speckled asphalt, tyre wear, worn paint and textured grass.

Things learned the hard way:
- High `metalness` under a bright sky makes paint look washed out. Paint uses metalness between 0.35 and 0.45 and an `envMapIntensity` of 0.85.
- Scenery placed at random can cut through the road. Hills stay more than 640 m from the centre line with a radius under 290 m.
- Always check from more than one camera angle. A model can look fine from behind and broken from the side.

### 6.7 Cleaning up when you rebuild a scene

If a game rebuilds its scene (Redline does when you change its look or traffic option), clean up first or GPU memory leaks. Go through the scene and call `dispose()` on every geometry, material and `material.map`, dispose render targets, then call `scene.clear()`. See `disposeScene`. After that, clear every cached reference to the things you just disposed (`debrisGeo = null`, the car geometry cache, the police car pool), or the next run uses dead resources.

---

## 7. Redline Highway

Four files, loaded in this order:

| File | Exposes | What it does |
|---|---|---|
| `cars.js` | `RL.SPECS`, `RL.makeCar`, `RL.makeCop`, `RL.disposeCarCache` | Builds car models from numbers, including the police car |
| `people.js` | `RL.makePerson`, `RL.makeBike`, `RL.disposePeopleCache` | Builds pedestrians, cyclists and motorbike riders |
| `world.js` | `RL.buildWorld`, `RL.ROAD_LIMIT` | Builds the environment and its materials for each look |
| `game.js` | nothing | Driving, traffic, police, collisions, crash physics, camera, audio, HUD |

### 7.1 Units and coordinates

Metres, seconds, and metres per second (multiply by 3.6 for km/h). Lanes are 3.6 m wide, centred at x = -5.4, -1.8, 1.8 and 5.4. The drivable half-width is `RL.ROAD_LIMIT` (9.05 m). Forward is negative Z.

### 7.2 The moving reference frame

This is the key idea in the whole game. The player never moves along Z. Instead there's one number, `frameV`, which is how fast the reference frame is moving forward.

- While you're driving, `frameV = P.speed`.
- Everything else stores its ground velocity as `vz`. Negative means it's travelling forward, positive means it's coming toward you.
- Each frame, its z on screen changes by `(vz + frameV) * dt`.

So a car doing 30 m/s forward (`vz = -30`) while you do 80 drifts toward you at 50 m/s. An oncoming car (`vz = +30`) closes at 110. Scenery (`vz = 0`) goes past at `frameV`. Sparks, smoke, debris and police cars all follow the same rule, which is why they fall behind correctly.

During a crash, `frameV` follows your wreck (`frameV = -P.body.vel.z`), so the camera stays with it while everything else keeps its own momentum.

If you add anything that exists in the world, give it a ground velocity and apply `(vz + frameV) * dt`. Don't special-case it.

### 7.3 State and flow

`state` is one of `"attract"`, `"drive"`, `"crash"` or `"busted"` (caught by the police, see [7.12](#712-police-pursuit)).

- `build()` throws everything away and rebuilds the world, materials, effects and player car. It runs on load and when the look or traffic option changes, and records `built = mode + trafficMode`.
- `start()` is the shell's `onStart`. It rebuilds only if those options changed, then calls `resetRun()`, fills the road with traffic (`prefill`) and sets `state = "drive"`.
- `resetRun()` releases traffic and police, clears wrecks, debris, smoke and sparks, rebuilds the player car (it might have lost wheels last time) and zeroes the run counters.
- `crash(e)` switches to `"crash"`, turns the cars involved into rigid bodies, and calls `S.gameOver` 2.3 s later.

The main loop runs in a fixed order, and the order matters: `drive`, set `frameV`, `world.scroll`, `updateTraffic`, `updateCops`, `updatePeople`, `updateBodies`, `updateChunks`, `updateFx`, `updateCamera`, render.

Slow motion: after a crash, the simulation runs at 0.2x speed for 1.1 s, then eases back to normal. The camera uses the real frame time so it stays smooth.

### 7.4 Cars are lofted, not boxed

The first version extruded a side outline, and the cars looked like bricks. Here's how they're built now (`cars.js`):

1. A car is described by five curves along its length, from tail to nose: `hw` (half-width), `belt` (shoulder height), `top` (roof, bonnet and boot height), `wt` (half-width of the top surface) and `yb` (underside height). Each curve is a list of `[x, value]` points joined with smoothstep (`curve`).
2. `section(sp, x)` turns those five numbers into a 10-point half cross-section (underside, sill, widest point, shoulder, window, roof edge, roof centre), mirrored into an 18-point ring.
3. `loft(sp)` places a ring roughly every 13 cm, with extra rings around each axle, and stitches neighbouring rings together.
4. Wheel arches: near an axle, the lower side points are pushed up onto a circle of radius `wheelR + 0.075`. The extra rings keep the arch round.
5. Glass is part of the same mesh with a second material. A face becomes glass if the cabin is tall enough there and it falls inside the side window, windscreen or rear window range.
6. The end caps get their own vertices so the bumpers keep sharp edges.
7. After building, one known vertex normal is checked. If it points inward, every triangle is flipped, so the winding order can't end up wrong.
8. For the neon look, the same grid produces a line outline along the body's character lines.

Details like lamps, mirrors, grille, plate and wheels, plus the player's wing, splitter, light bar and exhausts, are small boxes and squashed spheres placed using the same curves. If you reshape the body, they follow it.

Wheels are cylinders with three material slots: tyre on the side and an alloy texture on each face, so you can see them spin.

`makeCar(type, color, T, isPlayer)` returns `{ group, chassis, wheels, blinkL, blinkR, tails, spec }`. `group` is the root (position and heading). `chassis` holds the body so it can roll and pitch without tilting the wheels.

`makeCop(T)` builds a sedan through `makeCar` and adds the police details: black paint, white door panels with "POLICE" painted on a canvas, a push bar and a roof light bar. It also returns `red` and `blue` lists of the lit lamp meshes so the game can flash them.

### 7.5 Looks (`world.js`)

`RL.buildWorld(scene, renderer, mode, twoWay)` returns:

```js
{ T,             // materials: paint(color,isPlayer), cargo(color), glass, tire, cap, dark, chrome,
                 //            head, tail, amber, plate, edge(color), colors[], playerColor, neon, shadows
  neon, baseFov, sparkColors, smokeColor, flameColor,
  scroll(d),     // move everything d metres toward the camera
  dispose() }
```

`game.js` and `cars.js` never check which look is active, apart from reading `T.neon` and `T.shadows`. To add a third look (night, desert, rain), write a `buildX` function that returns the same shape, branch to it in `RL.buildWorld`, and add a button to the Style row in the menu. Nothing else should need to change. If you catch yourself writing `if (mode === ...)` in `game.js`, that logic probably belongs in the look object instead.

### 7.6 Traffic (`updateTraffic`)

- Lanes are `{ x, dir, speed }`. A `dir` of +1 travels with you, -1 comes toward you. One-way traffic has four lanes going your way at 37, 33, 29 and 25 m/s (the left lane is fastest). Two-way has two oncoming lanes on the left and two going your way on the right.
- Spawning is based on distance, not time. Each lane tracks how quickly its next car would close with you; when it reaches the required gap, the car appears at `SPAWN_Z` (600 m ahead, hidden by fog). Faster closing traffic and longer cars need more room. The extra space shrinks faster as the run goes on, but never cuts into the safety minimum. Cars placed at the start use the same checks.
- Fairness: the minimum gap leaves time to react and steer into another lane, plus room for hard braking. Spawn checks leave an escape lane open against the game's 125 m/s nitro top speed, even before you reach it. Lane-changing cars signal first and only move when there is room beside and ahead of them.
- Behaviour: cars slow for whatever is ahead in their lane (including you and police cars), brake hard for wrecks and pedestrians crossing, and now and then change lanes after signalling for 1.1 s.
- Cars are removed once they're more than 60 m behind or 900 m ahead.
- Close calls: the moment a car passes you, if the side gap is under 1.15 m and the closing speed is over 9 m/s, `closeCall` gives you points, grows your combo (3.2 s window, up to x12) and tops up nitro. Oncoming cars score double.

### 7.7 Hitting things (`drive`)

Contact is checked with simple overlapping boxes, then sorted by how the cars overlap and the difference in speed, `dv`:

| Case | When | What happens |
|---|---|---|
| Sideswipe | sideways overlap is smaller than the lengthwise overlap, at any `dv` | pushed apart with a steering kick; speed loss and damage scale with impact, plus sparks; no immediate wreck |
| Nose-to-tail bump | lengthwise contact, `dv` under 8, same direction | speeds matched, a little damage |
| Crash | other lengthwise contacts | `crash(e)` |

The guardrails stop you sideways, scrub off speed and add damage over time. At 100 damage, `crash(null)` spins you out with no other car involved; damage accumulated through impacts can still reach this limit. `hitCd` cooldowns stop one contact from counting every single frame.

This graded response matters. Dying the instant you touch anything at 300 km/h feels unfair.

### 7.8 Crash physics

A wreck is a rigid body: `{ pos, vel, q (orientation), w (spin), m, I, he (half size) }`. `I` is a single number for the moment of inertia. That isn't physically accurate, but it's stable and it looks right.

`impact(a, b)` handles two bodies hitting each other:
1. The direction `n` runs between their centres, flattened onto the ground.
2. Work out the closing speed along `n`. If they're already moving apart, stop.
3. The impulse is `j = -(1 + e) * vn / (1/ma + 1/mb)`, with restitution `e` = 0.25, applied to both. A 9-tonne truck barely moves, the car flies.
4. Add some lift based on how hard the hit was (capped at 7 m/s), spin from the off-centre contact point, a forward flip, and a little random tumble.
5. Effects scale with how bad it was: sparks, debris, smoke, shake and sound.

`stepBody(b, dt)` handles one body against the ground:
1. Apply gravity, move it (using the `frameV` rule) and rotate it by its spin.
2. For each of the box's 8 corners that's below the road, work out that corner's velocity (`vel + w × r`). If it's moving down, push it up (restitution 0.28) and apply friction (capped at 0.62 times the push). Both change the speed and the spin, which is what makes cars tumble, roll and slide instead of just bouncing.
3. Lift the body out of the road by the deepest corner.
4. Slow the spin, scrub speed so wrecks eventually stop, and bounce low wrecks off the guardrails.

`updateBodies` runs 3 sub-steps per frame and pushes overlapping wrecks apart. Traffic that runs into a wreck becomes a body too (`toBody`), which is how pile-ups happen.

NPC-only crashes still show their impact, but the wrecks stop causing more crashes. They are cleared after they have left the camera view for a short time. Crashes near the player can still shake the camera and make sound; distant off-screen crashes cannot. A crash involving the player's car keeps its full response, and ordinary traffic is never removed just for being off-screen.

Debris and loose wheels are simpler moving points in `chunks`. `looseWheel` uses `scene.attach` to pull a wheel off the car without moving it on screen.

If you tune any of this, change one number at a time and watch several crashes. Signs you've gone too far: cars launching into the sky (lift cap or restitution too high), wrecks that never settle (not enough damping), cars sinking into the road (not enough sub-steps for the speed).

### 7.9 Pedestrians, cyclists and motorbikes

The People row on the start panel turns these on or off (`peopleOn`). Changing it doesn't rebuild the scene.

**Models (`people.js`).** A person is a few capsules and a sphere joined at pivots. Each leg hangs from the hip, each arm from the shoulder, and the upper body sits in a group that pivots at the hips. Rotating those pivots gives you walking, pedalling, a seated lean, and a sprawled pose when someone gets hit. `makeBike(T, moto)` builds a bicycle or motorbike from scaled boxes and puts a helmeted rider on it. Geometries are shared through one cache, and materials are cached on the look object as `T._pm`.

**Kinds (`KINDS`, `spawnPerson`).**

| Kind | Where | Speed | Notes |
|---|---|---|---|
| `walk` | on the shoulder, x = ±8.5 | 1.2 to 1.8 m/s | either direction |
| `cross` | starts at ±8.6 and walks across | 1.7 to 2.8 m/s sideways | traffic brakes for them, they become `walk` once across |
| `cycle` | on the shoulder, x = ±7.7 | 6 to 9 m/s | outside the edge line so trucks don't clip them |
| `moto` | on a lane line (x = ±3.6 or 0) | 38 to 47 m/s | weaves between cars, some come toward you in two-way traffic |

They're plain entries in the `people` array and follow the `frameV` rule like everything else. Spawning is distance-based (`pplGap`, 110 to 300 m divided by `density()`), with at most 14 alive at once.

**Getting hit (`fling`).** People don't have their own physics system. When something hits one, `fling(p, hvx, hvz)` turns the model into a normal rigid body with `makeBody`, gives it the hitter's speed, some lift and a random spin, and marks it `light`. From then on `stepBody` tumbles it exactly like a wrecked car. A rider is taken off the bike first (with `scene.attach`) and thrown as a separate body, so bike and rider go different ways.

The `light` flag keeps this from messing up the rest of the game. Light bodies are skipped wherever bodies matter: traffic doesn't brake for them or pile into them, they make no sparks or smoke, and when bodies push apart it's weighted by mass, so a person can't shove a truck. If you add another small physical object (cones, barrels, signs), make it a `light` body and it'll just work.

Three things can send someone flying: you (`hitByPlayer`), a traffic car that runs into them, and a heavy wreck tumbling through.

**What it costs you (`hitByPlayer`).** Hitting someone doesn't end the run. It costs 12 damage (26 for a motorbike), 4% of your speed (12% for a motorbike), 300 points and your combo. With police on, it also raises your heat. Passing within 1 m without touching counts as a NEAR MISS and scores like a close call.

Testing aid: `?ppltest` puts a pedestrian, cyclist and motorbike in your path every 90 m, so you can watch the hit physics without hunting for them.

### 7.10 Driving and camera

- Acceleration: `a = k * (1 - (speed/vmax)^2)`, where `k` is 15 (30 with nitro) and `vmax` is 90 m/s (125 with nitro). That's 324 km/h normally and 450 km/h with nitro. Acceleration is strong at low speed and fades smoothly toward the top.
- Nitro: a boost needs at least 5% in the tank to start. Once the tank runs dry, `P.nosLock` blocks nitro until it refills to 15%, and the bar turns grey. The flames, camera pull-back and field-of-view kick follow `P.boostK`, which eases in and out instead of switching on and off. (Without the lock, holding the key on an empty tank used to fire the boost for single frames as the slow refill crossed the threshold, which flashed the flames.)
- Steering sets a sideways speed of `4.5 + min(10, speed * 0.11)` m/s, so you change lanes faster at high speed. Not realistic at all, and it's exactly why it's fun.
- The body rolls into turns and pitches when you accelerate and brake, the front wheels turn, and all the wheels spin.
- Camera: `C` cycles through three views (`camMode`, saved as `ubg:redline:cam`):
  - **Wide chase (the default).** High (5.6 m) and far back (13.5 m), with a wider lens that opens up a bit more with speed and nitro. Cars and police beside you and just behind you stay on screen. It became the default because the closer camera hid the police.
  - **Close chase.** The original low camera, 2.2 m up and 6.3 m back. Its field of view widens a lot with speed (+24° at top speed, +7° on nitro).
  - **Bonnet.** Mounted on the bonnet.

  All three lag sideways behind the car and shake a little at speed. Most of the feeling of speed comes from the field-of-view change.
- Audio (`setEngine`): three oscillators through a low-pass filter. The pitch follows a 6-gear table so it rises and drops on "gear changes"; its top gear follows the nitro speed cap. Wind noise grows with the square of your speed.

### 7.11 Tuning numbers

| What | Where | Current value |
|---|---|---|
| Top speed / with nitro | `PLAYER_SPEED` | 90 / 125 m/s (324 / 450 km/h) |
| Acceleration / with nitro | `drive`, `a` | 15 / 30 |
| Braking | `drive` | -28 m/s² |
| Nitro burn / passive refill | `drive` | 0.22 / 0.015 per second |
| Nitro needed to start / to unlock after empty | `drive` | 5% / 15% |
| Nitro per close call | `closeCall` | 0.14, head-on 0.22 |
| Close-call gap / minimum closing speed | `updateTraffic` | 1.15 m / 9 m/s |
| Lane speeds | `build`, `lanes` | see 7.6 |
| Traffic density ramp | `density` | 1 to 1.9 over 9 km |
| Kinematic traffic safety tests | `tools/test-redline-traffic.js` | 30, 85, 90, 105 and 125 m/s; same-lane, lateral and wall cases |
| Max traffic cars | `updateTraffic` | 34 |
| Vehicle mix | `TYPES` | 3 sedan, 2 hatch, 2 SUV, van, truck, sports |
| Slow motion | main loop | 0.2x for 1.1 s |
| Delay before GAME OVER | `crash` | 2.3 s |
| Score multiplier steps | `drive`, `mult` | 100 / 200 / 300 / 400 km/h, +2 wrong way, +1 in a pursuit |
| People spawn gap / max alive | `updatePeople` | 110 to 300 m divided by density / 14 |
| Mix of people | `spawnPerson` | 30% walk, 12% cross, 30% cycle, 28% moto |
| Cost of hitting someone | `hitByPlayer` | 12 damage (26 moto), -4% speed (-12% moto), -300 points |
| Near-miss gap | `updatePeople` | 1.0 m |
| Heat gain | `pursuit.js`, `updateCops` | steady time-based rise, faster above 300 km/h; close calls, wrong-way driving and takedowns add bounded heat; clean escapes cool it |
| Police alive per heat level | `MAX_COPS` | 1 / 2 / 2 / 3 / 4 |
| Police top speed | `copVmax` | capped 10 m/s below the damage-adjusted nitro speed (92 to 115 m/s undamaged) |
| Ram damage / cooldown | `updateCops` | 4 + 0.3 × `dv` / 2.2 s |
| BUSTED | `updateCops` | a cop between 10 m behind and 14 m ahead, you under 15 m/s, for 2.4 s |
| Takedown / losing a cop | `takedown`, `updateCops` | 1000 × heat level and 30% nitro / 400 points |

### 7.12 Police pursuit

The Police row on the start panel turns this on (`copsOn`, saved as `ubg:redline:cops`). Like People, changing it doesn't rebuild the scene. When it's on, a police car follows your car in the attract scene behind the menu.

**The car.** `RL.makeCop` (see 7.4). Each lamp on the light bar has a dim housing and a bright copy that's shown or hidden, and `game.js` adds a soft additive glow sprite over each side. The lamps double-flash red, then blue. There are no real lights in the scene for this, on purpose. Adding a light mid-run changes the light count, which makes three.js recompile every material and causes a stutter.

**Heat.** Heat rises slowly while you drive, faster above 300 km/h. Close calls, head-on misses, combos, sustained wrong-way driving and takedowns can push it up sooner, but event gains are capped so one burst cannot jump you straight to five stars. Losing a cop lowers heat a little. If you break contact and drive cleanly, heat starts to fall after a short cooldown. The bar under the stars shows progress to the next level.

Each star also changes the kind of pressure: level 1 starts with a patrol, level 2 brings backup, level 3 can send an interceptor from ahead, and levels 4–5 add more coordinated pressure and up to four active police cars. The game announces heat-level changes so you can feel the chase escalate or cool down.

On screen you'll see stars for the heat level, a BUSTED meter that fills when you're in trouble, and a red and blue glow along the bottom edge when a cop is right behind you (`#copwarn`), since even the wide camera can't see far back.

**How the police drive (`updateCops`).** Police cars are entries in the `cops` array and follow the `frameV` rule. Every frame, each one:

1. **Picks a spot to aim for** relative to you. A `ram` cop stages behind your rear quarter and moves in for a controlled side hit only when it is close and its speed is similar to yours; then it backs off briefly (`backT`). A `box` cop moves ahead before merging into your lane, then holds a spot 14 m in front. When a cop is far away, it heads for the lane next to yours.
2. **Turns the distance to that spot into a speed.** It's a simple proportional controller with limits: `want = frameV + clamp(err * 1.1, -45, 38)`. When it's closing in on you from behind, the closing speed is capped at `2.5 + err * 0.55`, so a cop arrives with a bump rather than a fatal crash. If you've almost stopped, police can reverse at up to 7 m/s, so one that overshot can still get to you.
3. **Steers around things.** `scan` finds the nearest thing ahead in a lane (traffic, wrecks, people, other police, you). Something only counts once it's within `10 + closing speed × 1.4` metres. If the current lane is blocked, the cop moves into the clearest neighbouring lane and brakes for what is in that lane, rather than the lane it left. Close to you, police stop yielding to one another, so a sharp move can bring their paths together.
4. **Handles contact.** Hitting you works like traffic: a scrape, a bump or a crash. Cops scrape apart at low speed, but a hard collision turns both into wrecks. If a cop hits traffic or a wreck, it becomes an ordinary rigid body (`toBody` and `impact`), and if that happens near you it counts as a takedown.

**Fairness rules.** These are written at the top of the police section in `game.js` too:
- Police only appear out of sight (75 m behind, or at the fog line ahead) and in a lane that's clear of traffic.
- Their closing speed is capped near contact, as described above.
- Their top speed stays below your damage-adjusted nitro speed, so you keep a way to escape.
- You only get busted if a cop is close, you're crawling, and it lasts 2.4 s. The meter drains again as soon as you get moving.

**How a run ends.** Damage from being rammed can wreck you like any other damage. If you get busted (`busted`), your car stops, the police park around you (`BUSTED_SLOTS`), and the camera circles until the GAME OVER panel shows "BUSTED". To escape, stay fast: a cop that falls 230 m behind gives up and you get 400 points ("LOST ONE").

**Scoring.** While a cop is within 150 m you get +1 on the score multiplier (PURSUIT BONUS). A takedown is worth 1000 times the heat level and refills 30% of your nitro.

**The siren (`setSiren`).** A sawtooth and a slightly detuned square wave through a low-pass filter, set up in `initAudio`. Far away it's a slow wail, and within 30 m it switches to a fast yelp, with a little pitch shift as cops close in or fall back. The volume follows the distance to the nearest cop. It goes quiet when you pause and after game over.

Testing aid: `?coptest` starts at heat level 2 with no traffic, and the first police arrive straight away, so a test script can watch the chase and the BUSTED sequence without crashing into traffic first.

---

## 8. The homepage

- `assets/games.js` is the only place a game gets registered. Each entry has `id`, `title`, `tagline` (one short line for the card), `desc` (two or three sentences for the featured banner), `cats` (category ids), `color` (accent colour), `controls` (short), and optionally `is3d`, `featured` and `isNew`.
- The order in the array is the order on the page. Put the newest or best game first.
- `featured: true` puts a game in the rotating banner. Keep that to four or five games.
- `isNew` shows a NEW badge. Take it off older games when you add a new one.
- Categories live in `window.CATEGORIES`. A category only makes sense if at least one game uses it.
- `portal.js` builds the page from the data with `buildHero`, `buildChips`, `buildGrid` and `buildRecent`. To change the homepage, change those functions or the data. Don't hand-write cards in `index.html`.
- All catalogue text goes through `esc()` before it's inserted as HTML. Please keep it that way.

---

## 9. Testing your work

### 9.1 A good way to work

1. **Read first.** Open the game's `game.js` and read it top to bottom before you change anything. Most are short. Find the function you need by name.
2. **Say the change in one sentence** and decide which function it belongs in.
3. **Make the smallest change that does it**, in the existing style.
4. **Run the smoke test** (9.2). It has to pass.
5. **Look at screenshots** of what you changed (9.3). Compare them with what you meant to do, not just with "no errors".
6. **Regenerate the thumbnail** if the look changed (9.4).
7. **Update this guide** if you changed a rule, an API or one of the tuning numbers listed here.
8. **Commit** with a message that says what changed and why.

### 9.2 Smoke test

The test tools need Playwright and Chromium. Install them globally, not in the repo, so the site keeps zero dependencies:

```bash
npm install -g playwright
npx playwright install chromium
```

Then:

```bash
NODE_PATH=$(npm root -g) node tools/check.js               # homepage and every game
NODE_PATH=$(npm root -g) node tools/check.js void-swarm    # just the games you name
SHOTS=/path/to/dir NODE_PATH=$(npm root -g) node tools/check.js   # also save screenshots
node tools/test-redline-traffic.js                         # Redline kinematic fairness tests
node tools/test-redline-pursuit.js                         # Redline pursuit heat and phase tests
node tools/test-redline-collision.js                       # Redline NPC collision feedback and cleanup
```

It serves the repo itself, opens each page in headless Chromium, starts the game, presses arrows and Space, clicks around, restarts once, and reports any JavaScript error, console error or missing file. It exits with code 1 if anything fails, and it also checks that every game in the catalogue has a thumbnail.

### 9.3 Looking at the game

Headless browsers usually have no real GPU, so 3D games can run at 3 to 10 frames per second there. That's normal and tells you nothing about real performance. It does mean game time passes slowly in tests, so wait longer than you'd expect.

To check how something looks, write a small throwaway Playwright script (keep it outside the repo) that:
- opens the page and waits about 1.5 s (2.5 s for Redline),
- optionally hides the UI with `page.addStyleTag({ content: '.ub-overlay,.ub-hud{display:none!important}' })`,
- presses Enter and holds keys with `keyboard.down` and `keyboard.up`,
- takes screenshots at a few moments,
- launches Chromium with `args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']` so WebGL works.

Then open the screenshots and actually look at them. Is anything cut off, hidden under the HUD, the wrong colour, poking through something else, or missing? Check at desktop size (1100x700) and on a phone profile (`devices['iPhone 13']`).

Redline has a few viewing aids:
- `?debug=<angle>` parks one of each vehicle, a police car and each kind of person next to you, and sets the menu camera's angle (in radians). Use it whenever you touch `cars.js` or `people.js`.
- `?ppltest` puts people in your path (see 7.9).
- `?coptest` starts a police chase straight away with no traffic (see 7.12).

To tell in a script that a run has ended: `!document.querySelector('.ub-overlay').classList.contains('hidden')`.

### 9.4 Thumbnails

`tools/thumbs.js` has a short "plan" for each game, which plays it for a few seconds to reach a good-looking moment. It hides the UI and saves `assets/thumbs/<id>.jpg` at 960x600.

```bash
python3 -m http.server 8765 &                      # from the repo root
NODE_PATH=$(npm root -g) node tools/thumbs.js my-game
```

For a new game, add a plan. Then look at the image. A thumbnail of an empty screen or a crashed car is worse than no thumbnail.

### 9.5 What the tests can't tell you

Frame rate on a real device, whether the controls feel good, whether the difficulty is right, and whether the sound is pleasant. When you open a pull request, say what you checked and what you couldn't, and play it yourself.

---

## 10. When something breaks

Every row here is a real bug from building this project, or close to one.

| What you see | Likely cause | Fix |
|---|---|---|
| `Cannot read properties of undefined (reading 'w')` on load | Using `view` in a resize callback before `fitCanvas` returned | The first sizing doesn't call the callback. Call your layout function yourself after `fitCanvas` |
| Something carries over into the next run | It isn't reset in `reset()` | Set every piece of run state in `reset()` |
| Reset logic "doesn't run" | The function was reassigned after being passed to `shell()` | Keep one `reset` function. The shell holds on to the original |
| Pressing Space to start also does the first action | Your key listener was added before `Arcade.shell()` | Create the shell first |
| The page hangs for seconds on load | `ctx.filter = "blur()"` on a big canvas, or a huge loop while painting a texture | Use radial gradients, keep texture loops in the tens of thousands |
| Numbers look like boxes with a slash through them | Numbers drawn in Orbitron | Use `var(--num)` or `'Exo 2'` |
| The game runs faster on some screens | Movement not multiplied by `dt` | Use speeds per second times `dt` |
| A fast object goes through things | It moves further than the obstacle is thick in one step | Sub-step the movement |
| Everything drifts or doubles up over time | The canvas transform keeps stacking | `ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)` at the start of `draw` |
| A 2D game slows down as things multiply | `shadowBlur` on every entity, or lists that never shrink | Glow sprites (5.6), cap and clean up lists |
| A 3D model is invisible or inside out | Triangle winding is reversed | Check a known normal and flip, like `loft` does |
| 3D colours look washed out | Metalness too high under a bright sky | Lower `metalness` and `envMapIntensity` |
| 3D scenery cuts through the road | Random placement with no keep-out zone | Limit where things can go (see the hills in `buildReal`) |
| A 3D game stutters when things appear | Meshes or materials created mid-run, or lights added mid-run | Pool and reuse, share geometries and materials, fake lights with sprites |
| Errors or black meshes after changing Redline's menu options | Something still points at a disposed geometry or material | Clear the caches in `build()` |
| The menu runs off a short screen | Too much `howto` text or too many options | Keep `howto` to two lines. The panel scrolls, but shorter is better |
| No sound | Audio created before the player interacted, or not connected to `master` | Create nodes in `onStart`, connect them to `Arcade.audio().master` |
| A held key stays "stuck" after a menu | The `keyup` happened while a panel had focus | Clear the `keys` map when control is taken away or given back |
| Effects flicker for a single frame | A state that toggles on a threshold, like Redline's old nitro bug | Add a gap between the on and off thresholds and ease visuals in and out |
| A thumbnail is missing on the homepage | No `assets/thumbs/<id>.jpg` | Add a plan in `tools/thumbs.js` and run it |
| The best score doesn't show on the homepage | The shell `id` doesn't match the catalogue `id` | Make the folder name, shell id and catalogue id the same |
| Works from a server but not from disk | An ES module, or `fetch` of a local file | Classic scripts only, put data in JS |

---

## 11. Before you call it done

**For every change**
- [ ] `tools/check.js` passes.
- [ ] You looked at screenshots of what you changed, at desktop and phone size.
- [ ] Nothing new is loaded from the internet and there's still no build step.
- [ ] The code matches the existing style (IIFE, `var`, shell first).
- [ ] This guide and the README still describe how things actually work.

**For a new or reworked game**
- [ ] It uses `Arcade.shell` with an id that matches its folder and catalogue entry.
- [ ] Attract mode shows something moving behind the menu.
- [ ] It plays with a keyboard and with touch, and with a mouse where that makes sense.
- [ ] Restarting gives a clean run with nothing carried over.
- [ ] It starts easy, ramps up smoothly and has a cap.
- [ ] It has at least one way to trade risk for reward.
- [ ] Every important event has a sound, particles, and a popup or shake.
- [ ] Death is clear, has an effect, and the game-over panel shows a stats line.
- [ ] Pause freezes the game. Mute silences everything, including continuous sounds.
- [ ] Nothing important is hidden under the 56 px HUD.
- [ ] Generated content can never be impossible, and the rule is written in a comment.
- [ ] It's listed in `assets/games.js`, has a thumbnail, and has a row in the README table.
- [ ] It fits the arcade's look, or offers a different look on purpose as an option (like Redline does).

### What "good" has meant here

Nova Arcade is meant to be full of games that are fun to replay, look good and feel finished. In practice, what made the difference was rarely the first version of anything. It was the second pass:

- The first cars were extruded boxes and passed every test. They got rebuilt as lofted bodies because the screenshot looked wrong.
- The paint, fog, hill placement, the ship's glow and the tower colours were all changed after looking at a rendered frame.
- Crashes got slow motion, flying wheels and pile-ups, because a car that simply stopped was correct but boring.
- The default camera moved higher and further back once police were added, because a chase you can't see isn't fun.

So build it, look at it honestly, and fix whatever looks weakest. Repeat until nothing looks cheap. A passing test is where the review starts, not where it ends.

---

## 12. Recipes

### Add a new 2D game
1. Create `games/<id>/index.html` and `game.js` from the template in 4.3.
2. Build it in this order, running it after each step: draw a still scene, make input move the player, add the main obstacle or goal, add death and `S.gameOver`, add scoring, ramp the difficulty, add the effects from 5.11, add attract mode, add touch controls.
3. Add an entry at the top of `window.GAMES` in `assets/games.js`, and move `isNew` to it.
4. Add a plan to `tools/thumbs.js`, run it, and look at the image.
5. Add a row to the README table.
6. Run `tools/check.js`.

### Add a new 3D game
Same steps as above, plus: load `vendor/three.min.js` before `arcade.js`, copy the renderer setup from 6.1, scroll the world instead of the player (6.2), and pool every mesh you spawn (5.5).

### Add a vehicle to Redline Highway
Add an entry to `SPECS` in `cars.js` with the five curves plus `L, W, H, wheelR, wb, mass` and the three glass ranges. Add its name to `TYPES` in `game.js` (repeat the name to make it more common). Then look at it in both looks with `?debug`. Keep the top of the wheel arch (`wheelR*2 + 0.075`) below the body line above it, or the wheel pokes through.

### Add a third look to Redline Highway
See 7.5.

### Tune the police in Redline Highway
Start with the police rows of the tuning table in 7.11. Play with `?coptest` to see a chase quickly, then play a normal run with traffic, since traffic is what makes police crash and get stuck. Keep police slower than the player's damage-adjusted nitro speed, or escaping stops being possible.

### Add an upgrade to Void Swarm
Add an object to the `UPGRADES` array: `{ id, name, desc, ic, c, max, apply }`. `apply` changes the player `P`. If it needs new behaviour, add a field to `P` in `reset()` and read it in `update`. The level-up cards and keyboard shortcuts pick it up automatically.

### Add a power-up to Pulse Breaker
Add the type to `spawnDrop` (the weights), `DROP_COLOR`, `DROP_LABEL`, the popup label map, and the `if/else` in the catch code in `update`. Timed effects use a countdown variable like `fireT`.

### Add a piece to Block Blitz
Add a list of `[x, y]` cells to `SHAPES`, with the top-left of its bounding box at `[0, 0]`.

### Add a homepage category
Add `{ id, label }` to `window.CATEGORIES` and put the id in at least one game's `cats`.

### Change the look of every game's menu or HUD
Edit `shared/game.css`. It affects every game, so run the full smoke test and look at two or three different games.

### Change something in `shared/arcade.js`
Nine games depend on it. Add things rather than changing them: new optional fields and new functions are safe, changing what an existing one does is not. Run the full smoke test.
