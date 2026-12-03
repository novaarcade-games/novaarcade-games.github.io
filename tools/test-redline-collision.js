const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const window = {};
const source = fs.readFileSync(path.join(__dirname, '../games/redline-highway/collision.js'), 'utf8');
vm.runInNewContext(source, { window, Math });
const collision = window.RL.NpcCollision;
const playerCollision = window.RL.PlayerCollision;

assert.strictEqual(playerCollision.classifyTrafficContact(0.8, 3.2, 70, false), 'sideswipe', 'side impacts remain a sideswipe at high closing speeds');
assert.strictEqual(playerCollision.classifyTrafficContact(0.3, 3.2, 12, true), 'sideswipe', 'broad side contact is treated as an impact, not an instant crash');
assert.strictEqual(playerCollision.classifyTrafficContact(3.2, 0.8, 7, true), 'bump', 'low-speed same-direction nose-to-tail contact remains a bump');
assert.strictEqual(playerCollision.classifyTrafficContact(3.2, 0.8, 8, true), 'crash', 'hard lengthwise contact remains a crash');
assert.strictEqual(playerCollision.classifyTrafficContact(3.2, 0.8, 7, false), 'crash', 'low-speed oncoming lengthwise contact remains a crash');

assert.strictEqual(collision.shouldCull(1, 1, false), true, 'wrecks clear after their off-screen grace period');
assert.strictEqual(collision.shouldCull(0.79, 1, false), false, 'wrecks remain long enough to show their impact');
assert.strictEqual(collision.shouldCull(1, 0.74, false), false, 'briefly off-screen wrecks are retained');
assert.strictEqual(collision.shouldCull(1, 1, true), false, 'visible wrecks stay in view');
assert.strictEqual(collision.shouldCull(1, 1, false, true), false, 'player-involved bodies are never culled by NPC cleanup');

const remote = collision.feedback(false, false, 200, 1);
assert.strictEqual(remote.shake, 0, 'off-screen NPC crashes do not shake the player camera');
assert.strictEqual(remote.sound, false, 'off-screen NPC crashes do not play a global impact sound');

const nearby = collision.feedback(false, true, 60, 1);
assert(Math.abs(nearby.shake - 0.3) < 1e-10, 'visible NPC impacts have distance-scaled shake');
assert.strictEqual(nearby.sound, true, 'visible NPC impacts retain their sound');

const player = collision.feedback(true, false, 200, 1);
assert.strictEqual(player.shake, 1.5, 'player-involved crashes retain full camera shake');
assert.strictEqual(player.sound, true, 'player-involved crashes retain their sound');

console.log('Redline NPC collision tests passed');
