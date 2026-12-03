const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const window = {};
const source = fs.readFileSync(path.join(__dirname, '../games/redline-highway/traffic.js'), 'utf8');
vm.runInNewContext(source, { window, Math });
const safety = window.RL.TrafficSafety;

const changeAtMax = safety.laneChangeTime(125, 3.6);
assert(Math.abs(changeAtMax - 0.355) < 0.002, 'lane-change time follows the steering ramp');
assert(Math.abs(safety.playerGap(125, -37.52, 2.25, 2.25) - 122.5) < 0.2, 'oncoming clearance includes reaction, lane change, dimensions and braking');
assert(safety.playerGap(125, 37.52, 2.25, 4.2) > safety.playerGap(125, 37.52, 2.25, 2.25), 'longer vehicles require more clearance');
assert(safety.playerGap(125, -37.52, 2.25, 2.25) > safety.playerGap(125, 37.52, 2.25, 2.25), 'oncoming traffic uses summed closing speed');
assert(safety.minLateralGap(0.98, 1.25, 125) < 3.6, 'adjacent lanes retain physical lateral clearance');
assert(safety.minLateralGap(0.98, 1.25, 125) > safety.minLateralGap(0.98, 1.25, 30), 'lateral margin grows with speed');

const speeds = [30, 85, 90, 105, 125];
for (let i = 0; i < speeds.length; i++) {
  const speed = speeds[i];
  const npcSignedSpeed = -37.52;
  const minimum = safety.playerGap(speed, npcSignedSpeed, 2.25, 2.25);
  for (const density of [1, 1.9]) {
    assert(safety.spawnGap(speed, npcSignedSpeed, 2.25, 2.25, 0, density) >= minimum, 'scheduled headway never falls below its kinematic minimum');
  }
  const earlyGap = safety.spawnGap(speed, npcSignedSpeed, 2.25, 2.25, 90, 1);
  const middleGap = safety.spawnGap(speed, npcSignedSpeed, 2.25, 2.25, 90, 1.45);
  const lateGap = safety.spawnGap(speed, npcSignedSpeed, 2.25, 2.25, 90, 1.9);
  assert(earlyGap > middleGap && middleGap > lateGap && lateGap >= minimum, 'difficulty shrinks only the surplus, never the safety minimum');
  assert(Math.abs(lateGap - minimum - 90 / Math.pow(1.9, 3)) < 0.0001, 'late-run surplus follows the cubic density taper');
  if (i) assert(minimum > safety.playerGap(speeds[i - 1], npcSignedSpeed, 2.25, 2.25), 'headway scales up with player speed');
}

function lane(x, dir) { return { x, dir }; }
function car(l, z) { return { lane: l, dir: l.dir, speed: 30, hl: 2.25, hw: 0.92, z: z, target: null }; }
const fourLanes = [lane(-5.4, 1), lane(-1.8, 1), lane(1.8, 1), lane(5.4, 1)];
const candidate = { signedSpeed: 30, hl: 2.25, hw: 0.92 };
for (let i = 0; i < speeds.length; i++) {
  const traffic = [car(fourLanes[0], -600), car(fourLanes[1], -600), car(fourLanes[2], -600)];
  assert(!safety.canSpawn(fourLanes[3], -600, candidate, traffic, fourLanes, speeds[i], 2.25), 'spawn cannot complete a four-lane wall');
  traffic.pop();
  assert(safety.canSpawn(fourLanes[3], -600, candidate, traffic, fourLanes, speeds[i], 2.25), 'a route remains when one lane is clear');
}

const twoWayLanes = [lane(-5.4, -1), lane(-1.8, -1)];
const oncoming = { signedSpeed: -31, hl: 2.35, hw: 0.92 };
assert(!safety.canSpawn(twoWayLanes[1], -600, oncoming, [car(twoWayLanes[0], -600)], twoWayLanes, 125, 2.25), 'two-way oncoming lanes cannot both be filled in the safety envelope');

const farTraffic = [car(fourLanes[0], -680), car(fourLanes[1], -680), car(fourLanes[2], -680)];
assert(!safety.canSpawn(fourLanes[3], -600, candidate, farTraffic, fourLanes, 30, 2.25, 125), 'spawn corridor anticipates reachable top speed');

const sameLaneTraffic = [car(fourLanes[0], -600 + safety.playerGap(125, 30, 2.25, 2.25) - 1)];
assert(!safety.canSpawn(fourLanes[0], -600, candidate, sameLaneTraffic, fourLanes, 125, 2.25), 'same-lane spawn respects kinematic clearance');
sameLaneTraffic[0].z += 2;
assert(safety.canSpawn(fourLanes[0], -600, candidate, sameLaneTraffic, fourLanes, 125, 2.25), 'same-lane spawn is allowed beyond kinematic clearance');

console.log('Redline traffic safety tests passed');
