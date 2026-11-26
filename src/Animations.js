(function () {
  'use strict';
  /* All times are seconds. A pose is numeric and can be blended without DOM reads. */
  window.MascotAnimations = Object.freeze({
    idle: { duration: 4, loop: true, samples: 6 },
    walking: { duration: 0.95, loop: true, samples: 8 },
    running: { duration: 0.58, loop: true, samples: 8 },
    jumping: { duration: 1.05, loop: false, samples: 6 },
    sitting: { duration: 4, loop: true, samples: 6 },
    sleeping: { duration: 4.8, loop: true, samples: 6 },
    talking: { duration: 1.1, loop: true, samples: 6 },
    laughing: { duration: 1, loop: true, samples: 6 },
    angry: { duration: 1.5, loop: true, samples: 6 },
    confused: { duration: 2.4, loop: true, samples: 6 },
    dancing: { duration: 1.6, loop: true, samples: 8 },
    flying: { duration: 0.65, loop: true, samples: 8 },
    spawning: { duration: 0.7, loop: false, samples: 6 },
    despawning: { duration: 0.65, loop: false, samples: 6 }
  });
  window.MascotStates = Object.freeze({ walk: 'walking', run: 'running', jump: 'jumping', sit: 'sitting', sleep: 'sleeping', talk: 'talking', laugh: 'laughing', dance: 'dancing', fly: 'flying', spawn: 'spawning', despawn: 'despawning' });
}());
