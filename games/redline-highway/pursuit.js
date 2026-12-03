(function () {
  "use strict";

  var MAX_HEAT = 4, EVENT_WINDOW = 6, EVENT_CAP = 0.12, ACTION_COOLDOWN = 6, CLEAN_DELAY = 8, CLEAN_DECAY = 0.035;
  var PHASES = ["", "PATROL", "BACKUP", "INTERCEPT", "COORDINATED", "FULL PURSUIT"];

  function create() {
    return { heat: 0, eventWindow: 0, eventGain: 0, actionCooldown: 0, cleanTime: 0 };
  }
  function level(heat) { return Math.min(5, 1 + Math.floor(Math.max(0, heat))); }
  function progress(heat) {
    heat = Math.max(0, Math.min(MAX_HEAT, heat));
    return heat >= MAX_HEAT ? 1 : heat - Math.floor(heat);
  }
  function award(state, amount) {
    if (!(amount > 0) || state.heat >= MAX_HEAT) return 0;
    if (state.eventWindow <= 0) {
      state.eventWindow = EVENT_WINDOW;
      state.eventGain = 0;
    }
    var gain = Math.min(amount, EVENT_CAP - state.eventGain, MAX_HEAT - state.heat);
    if (gain <= 0) return 0;
    state.eventGain += gain;
    state.heat += gain;
    state.actionCooldown = ACTION_COOLDOWN;
    state.cleanTime = 0;
    return gain;
  }
  function reduce(state, amount) {
    if (!(amount > 0)) return 0;
    var loss = Math.min(amount, state.heat);
    state.heat -= loss;
    return loss;
  }
  function update(state, dt, speed, canCool) {
    if (!(dt > 0)) return;
    state.eventWindow = Math.max(0, state.eventWindow - dt);
    var cooldownBefore = state.actionCooldown;
    state.actionCooldown = Math.max(0, state.actionCooldown - dt);
    var passiveRate = (speed > 83 ? 1.5 : 1) / 32, passive = dt * passiveRate;
    var heatBefore = state.heat;
    state.heat = Math.min(MAX_HEAT, state.heat + passive);
    if (!canCool) state.cleanTime = 0;
    else {
      var cleanDt = Math.max(0, dt - cooldownBefore);
      if (cleanDt > 0) {
        var oldCleanTime = state.cleanTime;
        state.cleanTime += cleanDt;
        var coolDt = Math.max(0, state.cleanTime - CLEAN_DELAY) - Math.max(0, oldCleanTime - CLEAN_DELAY);
        var passiveDuringCool = Math.min(passiveRate * coolDt, Math.max(0, MAX_HEAT - heatBefore - passiveRate * (dt - coolDt)));
        state.heat = Math.max(0, state.heat - passiveDuringCool - CLEAN_DECAY * coolDt);
      } else state.cleanTime = 0;
    }
  }
  function phase(level) { return PHASES[Math.max(1, Math.min(5, level))]; }
  function aheadChance(level) { return level < 3 ? 0 : level === 3 ? 0.3 : level === 4 ? 0.4 : 0.5; }
  function role(level, boxPresent) { return level >= 2 && !boxPresent ? "box" : "ram"; }
  function copMaxSpeed(level, playerNitroVmax, margin) {
    return Math.max(15, Math.min(86 + level * 6, playerNitroVmax - margin));
  }
  function chooseLane(currentX, targetX, candidates) {
    var best = null, bestScore = -1e9;
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (Math.abs(c.x - currentX) > 4) continue;
      var score = Math.min(c.distance, 300) - Math.abs(c.x - targetX) * 0.8 - Math.abs(c.x - currentX) * 1.5;
      if (score > bestScore) { best = c; bestScore = score; }
    }
    return best;
  }
  function maneuver(role, relativeZ, relativeSpeed, side, playerX, playerHalfWidth, copHalfWidth, roadLimit, peeling, boxBlocking) {
    var direction = side >= 0 ? 1 : -1;
    var separation = playerHalfWidth + copHalfWidth;
    if (Math.abs(playerX + direction * (separation + 0.8)) > roadLimit) direction = -direction;
    if (role === "box") {
      boxBlocking = boxBlocking ? relativeZ <= -8 : relativeZ <= -20;
      return {
        slotZ: -14,
        targetX: boxBlocking ? playerX : playerX + direction * (separation + 0.7),
        side: direction,
        boxBlocking: boxBlocking,
        engage: false
      };
    }
    var ahead = relativeZ < -4;
    var engage = !ahead && !peeling && relativeZ <= 6 && Math.abs(relativeSpeed) <= 24;
    return {
      slotZ: ahead ? 8 : 2,
      targetX: playerX + direction * (peeling || !engage ? separation + 0.55 : separation - 0.25),
      side: direction,
      boxBlocking: false,
      engage: engage
    };
  }
  function copContact(lateralOverlap, longitudinalOverlap, relativeSpeed, closingSpeed) {
    if (closingSpeed <= 1.5) return "separate";
    return lateralOverlap < 0.5 && lateralOverlap < longitudinalOverlap && relativeSpeed < 22 ? "separate" : "impact";
  }

  window.RL = window.RL || {};
  window.RL.PursuitHeat = {
    create: create,
    level: level,
    progress: progress,
    award: award,
    reduce: reduce,
    update: update,
    phase: phase,
    aheadChance: aheadChance,
    role: role,
    copMaxSpeed: copMaxSpeed,
    chooseLane: chooseLane,
    maneuver: maneuver,
    copContact: copContact
  };
})();
