(function () {
  'use strict';
  const U = window.MascotUtils, TAU = Math.PI * 2;
  class AnimationController {
    constructor(seed) { this.state = 'idle'; this.time = 0; this.phase = seed % 100 / 100; this.pose = SvgRig.rest(); this.from = Object.assign({}, this.pose); this.blend = 1; }
    setState(state) { if (typeof state !== 'string' || !Object.hasOwn(MascotAnimations, state) || state === this.state) return; this.from = Object.assign({}, this.pose); this.state = state; this.time = 0; this.blend = 0; }
    update(dt, mascot) {
      const speed = mascot.manager.config.ANIMATION_SPEED;
      this.time += dt * speed; this.blend = Math.min(1, this.blend + dt / .22);
      if (this.state === 'walking' || this.state === 'running') this.phase += Math.abs(mascot.vx) * dt * 256 / (mascot.manager.config.MASCOT_SIZE * (2 * (this.state === 'running' ? 25 : 16) / .6));
      const target = this.sample(this.state, this.time, this.phase, mascot.seed, mascot.reducedMotion);
      if (this.state === 'jumping') {
        target.scaleY = mascot.grounded ? 1 - target.y * .008 : 1.03;
        target.scaleX = mascot.grounded ? 1 + target.y * .005 : .98;
        target.footLY = mascot.grounded ? (66 - target.y) / target.scaleY - 12 : 41;
        target.footRY = mascot.grounded ? target.footLY : 45;
      }
      const blend = U.smooth(this.blend);
      for (const key of Object.keys(target)) this.pose[key] = U.lerp(this.from[key], target[key], blend);
      return this.pose;
    }
    sample(state, t, phase, seed, reduced) {
      const p = SvgRig.rest(), spec = Object.hasOwn(MascotAnimations, state) ? MascotAnimations[state] : MascotAnimations.idle;
      const q = t / spec.duration * TAU, s = Math.sin(q), c = Math.cos(q);
      p.y = Math.sin(t * 2 + seed) * .8; p.head = Math.sin(t * 1.3 + seed) * 1.4;
      const blinkPhase = (t + seed % 37 * .17) % 4.9;
      p.blink = blinkPhase < .15 ? Math.sin(blinkPhase / .15 * Math.PI) : 0;
      p.gaze = Math.sin(t * .5 + seed) * .3;
      if (state === 'walking' || state === 'running') {
        const run = state === 'running', stride = run ? 25 : 16, f = phase * TAU;
        const a = Math.sin(f), b = Math.sin(f + Math.PI);
        p.y = -Math.abs(Math.cos(f)) * (run ? 6 : 2);
        p.lean = run ? -15 : -4; p.head = -p.lean * .55;
        const step = offset => {
          const u = ((phase + offset) % 1 + 1) % 1;
          if (u < .6) return { x: stride - 2 * stride * u / .6, lift: 0 };
          const swing = (u - .6) / .4;
          return { x: -stride + 2 * stride * U.smooth(swing), lift: Math.sin(swing * Math.PI) * (run ? 23 : 12) };
        };
        const left = step(0), right = step(.5);
        p.footLX = left.x - 4; p.footRX = right.x + 4;
        p.footLY = 54 - p.y - left.lift;
        p.footRY = 54 - p.y - right.lift;
        // Relaxed arms hang beside the body; running adds a stronger, low swing.
        p.armL = (run ? -15 : 8) + a * (run ? 32 : 16);
        p.armR = (run ? -15 : -8) - a * (run ? 32 : 16);
        p.elbowL = run ? 35 : 8 + Math.max(0, -a) * 6;
        p.elbowR = run ? 35 : 10 + Math.max(0, a) * 6;
        p.tail = run ? -1 : .2;
      } else if (state === 'sitting') {
        p.y = 35; p.lean = 24; p.head = -20; p.eye = .62;
        p.footLX = -33; p.footRX = 35; p.footLY = 19; p.footRY = 19;
        p.armL = 10; p.elbowL = -20; p.armR = -100; p.elbowR = -105; p.tail = .6;
      } else if (state === 'sleeping') {
        p.x = -36; p.y = 40 + Math.sin(q) * 1; p.lean = 70; p.head = -38;
        p.footLX = -33; p.footRX = 26; p.footLY = 14; p.footRY = 14;
        p.armL = -100; p.elbowL = 95; p.armR = -115; p.elbowR = 110;
        p.blink = 1; p.tail = 1.4; p.scaleY = 1 + s * .013;
      } else if (state === 'talking') {
        p.mouth = .3 + Math.abs(Math.sin(q * 2.3)) * .7; p.head = s * 4;
        p.armR = -85 + s * 18; p.elbowR = 45 + c * 18; p.gaze = .4;
      } else if (state === 'laughing') {
        p.y = -Math.abs(Math.sin(q * 2)) * 5; p.head = -10 + s * 6;
        p.mouth = .9; p.eye = .65; p.armR = -100; p.elbowR = 110; p.tail = 1;
      } else if (state === 'angry') {
        p.lean = -7; p.head = 8; p.eye = .8; p.gaze = .7;
        p.armR = -95 + s * 10; p.elbowR = 80; p.tail = -1.5;
        p.footRX = 18; p.footRY = 54 - Math.max(0, s) * 5;
      } else if (state === 'confused') {
        p.head = -15 + s * 6; p.gaze = -s * .8; p.eye = .3;
        p.armR = -150; p.elbowR = 80; p.handR = 20; p.tail = -.5;
      } else if (state === 'dancing') {
        p.x = s * 7; p.y = -Math.abs(Math.sin(q * 2)) * 7; p.lean = s * 12;
        p.head = -s * 10; p.armL = -135 + c * 30; p.armR = -135 - c * 30;
        p.elbowL = 50 + s * 30; p.elbowR = 50 - s * 30;
        p.footLX = -18 - p.x; p.footRX = 20 - p.x;
        p.footLY = 54 - p.y - Math.max(0, c) * 12; p.footRY = 54 - p.y - Math.max(0, -c) * 12; p.tail = s * 1.5;
      } else if (state === 'flying') {
        p.wingOpen = 1; p.wing = s; p.lean = -26; p.head = 20; p.y = s * 2;
        p.footLX = -15; p.footRX = 15; p.footLY = 35; p.footRY = 42;
        p.armL = -70; p.armR = -70; p.tail = -1;
      } else if (state === 'jumping') {
        const f = U.clamp(t / spec.duration, 0, 1);
        p.y = f < .18 ? Math.sin(f / .18 * Math.PI) * 8 : 0;
        p.armL = -105; p.armR = -125; p.elbowL = 55; p.elbowR = 70;
        p.footLY = 43; p.footRY = 48; p.tail = -1;
      } else if (state === 'spawning' || state === 'despawning') {
        const f = U.smooth(t / spec.duration), appear = state === 'spawning' ? f : 1 - f;
        p.opacity = appear; p.rootY = (1 - appear) * 18;
        p.scaleX = .94 + appear * .06; p.scaleY = .94 + appear * .06; p.tail = 1 - appear;
      }
      if (reduced) {
        p.x *= .3; p.y *= .7; p.head *= .5; p.tail *= .4;
        if (state === 'dancing') { p.lean *= .3; p.armL = -70; p.armR = -80; }
      }
      return p;
    }
  }
  window.AnimationController = AnimationController;
}());
