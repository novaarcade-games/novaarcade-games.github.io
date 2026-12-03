const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const window = {};
const source = fs.readFileSync(path.join(__dirname, '../games/redline-highway/respawn.js'), 'utf8');
vm.runInNewContext(source, { window, Math });
const chooseLane = window.RL.DevRespawn.chooseLane;
const lanes = [
  { x: -5.4, dir: 1 },
  { x: -1.8, dir: 1 },
  { x: 1.8, dir: 1 },
  { x: 5.4, dir: 1 }
];

const approaching = chooseLane(lanes, [
  { x: 1.8, z: -20, vx: 0, vz: -40, hw: 1, hl: 2.4 }
], 1.8, 60, 1, 2.4, 1.5);
assert.notStrictEqual(approaching, 1.8, 'respawn avoids a vehicle predicted to reach the player within the safety horizon');

const bestOpenLane = chooseLane(lanes, [
  { x: -5.4, z: 0, vx: 0, vz: 0, hw: 1, hl: 2.4 },
  { x: 1.8, z: 0, vx: 0, vz: 0, hw: 1, hl: 2.4 },
  { x: 5.4, z: 0, vx: 0, vz: 0, hw: 1, hl: 2.4 }
], 1.8, 50, 1, 2.4, 1.5);
assert.strictEqual(bestOpenLane, -1.8, 'when every lane but one is occupied, respawn selects the open lane');

const twoWayLane = chooseLane([
  { x: 0, dir: -1 },
  { x: 1.8, dir: 1 }
], [], 0, 50, 1, 2.4, 1.5);
assert.strictEqual(twoWayLane, 1.8, 'equally clear lanes prefer traffic moving with the player');

console.log('Redline dev respawn safety tests passed');
