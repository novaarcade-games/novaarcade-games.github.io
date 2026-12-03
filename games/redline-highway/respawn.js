(function () {
  "use strict";
  var RL = window.RL = window.RL || {};

  function chooseLane(lanes, hazards, playerX, playerSpeed, playerHalfWidth, playerHalfLength, horizon) {
    var bestX = playerX, bestScore = -1e9;
    for (var i = 0; i < lanes.length; i++) {
      var lane = lanes[i], clearance = 120;
      for (var j = 0; j < hazards.length; j++) {
        var h = hazards[j], relativeSpeed = h.vz + playerSpeed;
        var time = relativeSpeed ? Math.max(0, Math.min(horizon, -h.z / relativeSpeed)) : 0;
        var dx = Math.abs(lane.x - (h.x + h.vx * time)) - playerHalfWidth - h.hw - 0.75;
        var dz = Math.abs(h.z + relativeSpeed * time) - playerHalfLength - h.hl - 4;
        var gap = dx < 0 && dz < 0 ? Math.max(dx, dz) : Math.hypot(Math.max(0, dx), Math.max(0, dz));
        if (gap < clearance) clearance = gap;
      }
      var score = clearance - Math.abs(lane.x - playerX) * 0.15 - (lane.dir < 0 ? 8 : 0);
      if (score > bestScore) { bestScore = score; bestX = lane.x; }
    }
    return bestX;
  }

  RL.DevRespawn = { chooseLane: chooseLane };
})();
