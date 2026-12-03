const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const window = {};
const source = fs.readFileSync(path.join(__dirname, '../games/redline-highway/pursuit.js'), 'utf8');
vm.runInNewContext(source, { window, Math });
const pursuit = window.RL.PursuitHeat;

assert.strictEqual(pursuit.level(0), 1);
assert.strictEqual(pursuit.level(0.999), 1);
assert.strictEqual(pursuit.level(1), 2);
assert.strictEqual(pursuit.level(4), 5);
assert.strictEqual(pursuit.progress(0.4), 0.4);
assert.strictEqual(pursuit.progress(1.7), 0.7);
assert.strictEqual(pursuit.progress(4), 1);
assert.strictEqual(pursuit.phase(3), 'INTERCEPT');
assert.strictEqual(pursuit.aheadChance(2), 0);
assert.strictEqual(pursuit.aheadChance(3), 0.3);
assert.strictEqual(pursuit.aheadChance(4), 0.4);
assert.strictEqual(pursuit.aheadChance(5), 0.5);
assert.strictEqual(pursuit.role(1, false), 'ram');
assert.strictEqual(pursuit.role(2, false), 'box');
assert.strictEqual(pursuit.role(5, true), 'ram');
assert.strictEqual(pursuit.copMaxSpeed(1, 125, 10), 92);
assert.strictEqual(pursuit.copMaxSpeed(5, 125, 10), 115, 'highest-heat cops keep a 10 m/s margin below nitro speed');
assert.strictEqual(pursuit.copMaxSpeed(5, 81.25, 10), 71.25, "cop speed respects the player's damage-reduced nitro cap");

const pathChoice = pursuit.chooseLane(0, 3, [
  { x: 0, distance: 12, speed: 35 },
  { x: 3, distance: 180, speed: 80 }
]);
assert.strictEqual(pathChoice.x, 3, 'a clear adjacent lane is preferred to braking behind blocked traffic');
assert.strictEqual(pathChoice.speed, 80, 'the selected clear lane carries its own traffic speed');

const ramApproach = pursuit.maneuver('ram', 12, 35, 1, 0, 1, 1, 8.5, false, false);
assert.strictEqual(ramApproach.slotZ, 2, 'ram units close toward a position just behind the player');
assert.strictEqual(ramApproach.engage, false, 'a ram waits outside contact range while closing speed is high');
const ramEngage = pursuit.maneuver('ram', 2, 8, 1, 0, 1, 1, 8.5, false, false);
assert.strictEqual(ramEngage.engage, true, 'a ram commits from the rear quarter only at a controlled speed difference');
assert(ramEngage.targetX < ramApproach.targetX, 'the committed ram moves closer laterally than its staging position');
const ramPeel = pursuit.maneuver('ram', 2, 8, 1, 0, 1, 1, 8.5, true, false);
assert.strictEqual(ramPeel.engage, false, 'a ram peels away during its contact cooldown');
const boxStart = pursuit.maneuver('box', 0, 0, 1, 0, 1, 1, 8.5, false, false);
assert.strictEqual(boxStart.boxBlocking, false, 'a box unit stages alongside before moving ahead');
const boxSet = pursuit.maneuver('box', -21, 0, 1, 0, 1, 1, 8.5, false, boxStart.boxBlocking);
assert.strictEqual(boxSet.boxBlocking, true, 'a box unit moves into the lane only after it is clearly ahead');
assert.strictEqual(boxSet.targetX, 0);
const boxHold = pursuit.maneuver('box', -10, 0, 1, 0, 1, 1, 8.5, false, boxSet.boxBlocking);
assert.strictEqual(boxHold.boxBlocking, true, 'the box maneuver uses hysteresis instead of flickering at its threshold');
const edgeRam = pursuit.maneuver('ram', 2, 8, 1, 7, 1, 1, 8.5, false, false);
assert(edgeRam.targetX < 7, 'a ram chooses the road-interior side when the outside flank is unavailable');
assert.strictEqual(edgeRam.side, -1, 'a cop keeps the selected flank when the road edge blocks its first choice');
assert.strictEqual(pursuit.copContact(0.3, 1.2, 10, 4), 'separate', 'low-speed, narrow cop contact is resolved as a scrape');
assert.strictEqual(pursuit.copContact(0.8, 0.4, 10, 4), 'impact', 'head-on or broad cop contact becomes a physical crash');
assert.strictEqual(pursuit.copContact(0.3, 1.2, 25, 4), 'impact', 'high-speed cop contact becomes a physical crash');
assert.strictEqual(pursuit.copContact(0.8, 0.4, 30, 0), 'separate', 'overlap while separating does not create a wreck');

const normal = pursuit.create();
pursuit.update(normal, 32, 30, false);
assert(Math.abs(normal.heat - 1) < 1e-10, 'baseline progression remains one heat unit per 32 seconds');
assert.strictEqual(pursuit.level(normal.heat), 2);

const fast = pursuit.create();
pursuit.update(fast, 32, 90, false);
assert(Math.abs(fast.heat - 1.5) < 1e-10, 'speeds over 300 km/h retain the 1.5x heat rate');

const events = pursuit.create();
assert.strictEqual(pursuit.award(events, 0.2), 0.12);
assert.strictEqual(pursuit.award(events, 0.2), 0, 'positive event heat is capped at 0.12 per window');
assert.strictEqual(pursuit.award(events, 0.2), 0, 'event cap cannot be bypassed with repeated awards');
pursuit.update(events, 6, 30, false);
assert.strictEqual(pursuit.award(events, 0.2), 0.12, 'event budget renews after its window');
assert(events.heat <= 4, 'event awards cannot exceed maximum heat');

const cooling = pursuit.create();
pursuit.update(cooling, 8, 30, true);
const beforeCool = cooling.heat;
pursuit.update(cooling, 1, 30, true);
assert(Math.abs(cooling.heat - (beforeCool - 0.035)) < 1e-10, 'clean driving after the delay reduces heat net of passive gain');
const interrupted = cooling.heat;
pursuit.update(cooling, 1, 30, false);
assert(interrupted < cooling.heat, 'heat stops cooling when contact or risky driving interrupts the clean period');
const maxHeatCooling = pursuit.create();
maxHeatCooling.heat = 4;
maxHeatCooling.cleanTime = 8;
pursuit.update(maxHeatCooling, 1, 30, true);
assert(Math.abs(maxHeatCooling.heat - 3.965) < 1e-10, 'maximum heat cools at the same net rate without subtracting capped passive gain');

const actionLock = pursuit.create();
pursuit.award(actionLock, 0.1);
pursuit.update(actionLock, 14, 30, true);
const lockedHeat = actionLock.heat;
pursuit.update(actionLock, 1, 30, true);
assert(Math.abs(actionLock.heat - (lockedHeat - 0.035)) < 1e-10, 'an action award delays cooling until six seconds plus eight clean seconds have passed');

const reduced = pursuit.create();
reduced.heat = 1.1;
pursuit.reduce(reduced, 0.2);
assert(Math.abs(reduced.heat - 0.9) < 1e-10);
assert.strictEqual(pursuit.level(reduced.heat), 1, 'escaping can gradually lower the displayed heat level');

console.log('Redline pursuit heat tests passed');
