/* Redline Highway — kinematic safety rules for generated traffic. */
(function () {
  "use strict";
  var RL = (window.RL = window.RL || {});
  var REACTION = 0.35, BRAKE = 11, BODY_MARGIN = 0.75, LANE_WIDTH = 3.6;

  function laneChangeTime(speed, width) {
    var lat = 4.5 + Math.min(10, Math.max(0, speed) * 0.11);
    var lo = 0, hi = width / lat + 1;
    for (var i = 0; i < 32; i++) {
      var t = (lo + hi) / 2;
      var distance = lat * (t - (1 - Math.exp(-9 * t)) / 9);
      if (distance < width) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  }

  function minLongGap(closing, halfA, halfB, time) {
    time = Math.max(0, time);
    return halfA + halfB + BODY_MARGIN + Math.max(0, closing) * time + BRAKE * time * time / 2;
  }

  function playerGap(speed, npcSignedSpeed, playerHalfLength, npcHalfLength) {
    var time = REACTION + laneChangeTime(speed, LANE_WIDTH);
    var closing = Math.max(Math.abs(speed - npcSignedSpeed), speed);
    return minLongGap(closing, playerHalfLength, npcHalfLength, time);
  }

  function spawnGap(speed, npcSignedSpeed, playerHalfLength, npcHalfLength, extra, density) {
    return playerGap(speed, npcSignedSpeed, playerHalfLength, npcHalfLength) +
      Math.max(0, extra) / Math.pow(Math.max(1, density), 3);
  }

  function minLateralGap(halfA, halfB, speed) {
    return halfA + halfB + 0.35 + Math.min(0.35, Math.max(0, speed) * 0.0025);
  }

  function entityZ(entity) {
    return entity.body ? entity.body.pos.z : entity.z;
  }

  function entityHalfLength(entity) {
    return entity.body ? entity.body.he.z : entity.hl;
  }

  function entitySignedSpeed(entity) {
    return entity.body ? -entity.body.vel.z : entity.dir * entity.speed;
  }

  function canSpawn(lane, z, candidate, traffic, lanes, playerSpeed, playerHalfLength, maxPlayerSpeed) {
    var sameDirection = [], occupied = {}, corridorSpeed = Math.max(playerSpeed, maxPlayerSpeed || playerSpeed), i, j;
    for (i = 0; i < lanes.length; i++) {
      if (lanes[i].dir === lane.dir) sameDirection.push(lanes[i]);
    }

    for (i = 0; i < traffic.length; i++) {
      var other = traffic[i];
      if (other.dir !== lane.dir) continue;
      var otherZ = entityZ(other);
      var distance = Math.abs(z - otherZ);
      var otherHalfLength = entityHalfLength(other);
      var otherSignedSpeed = entitySignedSpeed(other);
      var currentGap = Math.max(
        playerGap(playerSpeed, candidate.signedSpeed, playerHalfLength, candidate.hl),
        playerGap(playerSpeed, otherSignedSpeed, playerHalfLength, otherHalfLength)
      );
      if ((other.lane === lane || other.target === lane) && distance < currentGap) return false;
      var corridorGap = Math.max(
        playerGap(corridorSpeed, candidate.signedSpeed, playerHalfLength, candidate.hl),
        playerGap(corridorSpeed, otherSignedSpeed, playerHalfLength, otherHalfLength)
      );
      if (distance >= corridorGap) continue;
      for (j = 0; j < sameDirection.length; j++) {
        if (sameDirection[j] !== lane && (sameDirection[j] === other.lane || sameDirection[j] === other.target)) occupied[j] = true;
      }
    }

    var occupiedCount = 0;
    for (i in occupied) occupiedCount++;
    return sameDirection.length < 2 || occupiedCount < sameDirection.length - 1;
  }

  RL.TrafficSafety = {
    laneChangeTime: laneChangeTime,
    minLongGap: minLongGap,
    playerGap: playerGap,
    spawnGap: spawnGap,
    minLateralGap: minLateralGap,
    canSpawn: canSpawn
  };
})();
