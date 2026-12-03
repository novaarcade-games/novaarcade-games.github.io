(function () {
  "use strict";
  var RL = window.RL = window.RL || {};

  RL.NpcCollision = {
    shouldCull: function (age, offscreenTime, visible, playerInvolved) {
      return !playerInvolved && !visible && age >= 0.8 && offscreenTime >= 0.75;
    },
    feedback: function (playerInvolved, visible, distance, severity) {
      if (playerInvolved) return { shake: 0.5 + severity, sound: true };
      if (!visible) return { shake: 0, sound: false };
      return {
        shake: (0.18 + severity * 0.42) * Math.max(0, 1 - distance / 120),
        sound: true
      };
    }
  };

  RL.PlayerCollision = {
    classifyTrafficContact: function (sideOverlap, lengthOverlap, speedDifference, sameDirection) {
      if (sideOverlap < lengthOverlap) return "sideswipe";
      if (sameDirection && speedDifference < 8) return "bump";
      return "crash";
    }
  };
})();
