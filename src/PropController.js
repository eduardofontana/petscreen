(function () {
  'use strict';
  const U = window.MascotUtils, S = U.svg;
  const specs = Object.freeze({
    mug: { label: 'Caneca vazia', duration: 5.5, speechAt: 3, phrase: 'Excelente. Nada.', offset: 62 },
    button: { label: 'Botão vermelho', duration: 4.6, speechAt: 2.7, phrase: 'Não fui eu.', offset: 62 },
    pillow: { label: 'Almofada', duration: 10.2, speechAt: 2.1, phrase: 'Me avisa quando acabar.' }
  });
  class PropController {
    constructor(manager) {
      this.manager = manager; this.active = null; this.lastType = null;
      this.nextAt = manager.time + U.random(15, 25);
    }
    owns(a) { return !!this.active && this.active.owner === a; }
    eligible(a, automatic) {
      return a && !a.isRemoved && a.grounded && !a.jumpPending && !a.message && !a.queue.length &&
        !['spawning', 'despawning', 'sleeping', 'jumping', 'flying'].includes(a.state) &&
        (!automatic || ['idle', 'walking'].includes(a.state));
    }
    fits(a) {
      const m = this.manager, c = m.config;
      return m.width >= c.MASCOT_SIZE * 1.65 + c.EDGE_MARGIN * 2 && m.height >= c.MASCOT_SIZE + c.GROUND_OFFSET + a.depth;
    }
    schedule() {
      const c = this.manager.config;
      this.nextAt = this.manager.time + U.random(c.PROP_INTERVAL_MIN, c.PROP_INTERVAL_MAX) / 1000;
    }
    start(a, type, automatic) {
      const m = this.manager, c = m.config;
      if (!Object.hasOwn(specs, type) || this.active || !c.ENABLE_PROPS || m.activeEvent || !this.eligible(a, automatic) || !this.fits(a)) return false;
      const size = c.MASCOT_SIZE, bounds = m.bounds();
      let direction = a.direction;
      if (direction > 0 && m.width - a.x < size * .8 + c.EDGE_MARGIN) direction = -1;
      else if (direction < 0 && a.x < size * .8 + c.EDGE_MARGIN) direction = 1;
      const offset = type === 'pillow' ? this.pillowOffset(a) : specs[type].offset;
      const propMargin = c.EDGE_MARGIN + size * .21;
      const propX = U.clamp(a.x + direction * size * .42, propMargin, m.width - propMargin);
      const targetX = propX - direction * offset * size / 256;
      if (targetX < bounds.min || targetX > bounds.max) return false;
      const scene = this.active = { owner: a, type, direction, propX, targetX, offset, phase: 'approach', started: m.time, phaseAt: m.time, age: 0, said: false };
      this.lastType = type; a.direction = direction; a.followTarget = null;
      a.setState('walking', Infinity); a.lastActivity = m.time;
      this.createVisual(scene); this.render();
      m.emit('prop_start', { username: a.username, propType: type }); return true;
    }
    createVisual(scene) {
      const m = this.manager;
      scene.svg = S('svg', { class: 'prop-scene', width: m.width, height: m.height, viewBox: '0 0 ' + m.width + ' ' + m.height, 'aria-hidden': 'true', 'data-prop': scene.type }, m.stage);
      scene.group = S('g', { stroke: '#fafaf0', 'stroke-width': '1.8', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, scene.svg);
      if (scene.type === 'mug') {
        S('path', { d: 'M-9-11 C10-13 10 12-9 10', fill: 'none', stroke: '#f4f2e8', 'stroke-width': '4' }, scene.group);
        S('path', { d: 'M-31-16 H-9 V9 Q-9 16-20 16 Q-31 16-31 9Z', fill: '#d6d4c9', stroke: '#f5f3e9' }, scene.group);
        S('ellipse', { cx: -20, cy: -16, rx: 11, ry: 3, fill: '#22272a', stroke: '#fff8' }, scene.group);
        S('path', { d: 'M-26-7 V6', fill: 'none', stroke: '#fff7', 'stroke-width': 2 }, scene.group);
      } else if (scene.type === 'button') {
        S('path', { d: 'M-23-9 Q0-17 23-9 V-3 Q0 5-23-3Z', fill: '#373d3b' }, scene.group);
        scene.cap = S('g', {}, scene.group);
        S('path', { d: 'M-15-16 Q0-23 15-16 V-10 Q0-3-15-10Z', fill: '#d75e5e' }, scene.cap);
        S('path', { d: 'M-9-16 Q0-20 9-16', fill: 'none', stroke: '#ffc1ad', 'stroke-width': 1.4 }, scene.cap);
        scene.spark = S('g', { opacity: 0, stroke: '#f6d66e', 'stroke-width': 2, fill: 'none' }, scene.group);
        S('path', { d: 'M-23-28 L-29-35 M0-31 V-42 M23-28 L29-35' }, scene.spark);
      } else {
        scene.cushion = S('g', {}, scene.group);
        S('path', { d: 'M-43 0 Q-51-8-38-17 Q0-21 38-17 Q51-8 43 0 Q0 4-43 0Z', fill: '#9b9c83' }, scene.cushion);
        S('path', { d: 'M-37-7 Q0-12 37-7 M-39-14 L-44-15 M39-14 L44-15', stroke: '#e7e5cf', 'stroke-width': 1, fill: 'none' }, scene.cushion);
      }
    }
    resize() {
      const scene = this.active; if (!scene) return;
      if (!this.fits(scene.owner)) { this.cancel('resize'); return; }
      const m = this.manager, c = m.config, a = scene.owner;
      scene.svg.setAttribute('width', m.width); scene.svg.setAttribute('height', m.height);
      scene.svg.setAttribute('viewBox', '0 0 ' + m.width + ' ' + m.height);
      const margin = c.EDGE_MARGIN + c.MASCOT_SIZE * .21;
      if (scene.phase === 'approach') {
        scene.propX = U.clamp(scene.propX, margin, m.width - margin);
        scene.targetX = scene.propX - scene.direction * scene.offset * c.MASCOT_SIZE / 256;
        const b = m.bounds(); if (scene.targetX < b.min || scene.targetX > b.max) { this.cancel('resize'); return; }
      } else if (scene.phase === 'acting') scene.propX = a.x + scene.direction * scene.offset * c.MASCOT_SIZE / 256;
      scene.propX = U.clamp(scene.propX, margin, m.width - margin); this.render();
    }
    update() {
      const m = this.manager, now = m.time;
      if (!m.config.ENABLE_PROPS) { if (this.active) this.cancel('disabled'); return; }
      const scene = this.active;
      if (!scene) {
        if (now < this.nextAt || m.activeEvent) return;
        const actor = m.getAll().find(a => this.eligible(a, true) && this.fits(a));
        if (!actor) return;
        const types = Object.keys(specs).filter(type => type !== this.lastType);
        this.start(actor, types[Math.floor(Math.random() * types.length)], true); return;
      }
      const a = scene.owner;
      if (a.isRemoved || m.get(a.username) !== a || !a.grounded || a.queue.length || (a.message && a.messageSource !== 'prop') || m.activeEvent || a.state === 'despawning') { this.cancel('interrupted'); return; }
      a.interactionUntil = now + .2; scene.age = now - scene.phaseAt;
      if (scene.phase === 'approach') {
        if (Math.abs(a.x - scene.targetX) < .65 && Math.abs(a.vx) < 3) {
          a.x = scene.targetX; a.vx = 0; a.setState('idle', Infinity);
          scene.phase = 'acting'; scene.phaseAt = now; scene.age = 0;
        } else if (scene.age > 5) this.cancel('unreachable');
      } else if (scene.phase === 'acting') {
        const spec = specs[scene.type];
        if (!scene.reacted && scene.age >= (scene.type === 'mug' ? 3 : scene.type === 'button' ? 1.6 : 2.8)) {
          scene.reacted = true; a.reactions.show(scene.type === 'mug' ? '🙄' : scene.type === 'button' ? '😈' : '😴', 'prop');
        }
        if (!scene.said && scene.age >= spec.speechAt) {
          scene.said = true; a.showMessage(spec.phrase, 2.7, false, 'prop');
        }
        if (scene.age >= spec.duration) {
          this.clearSpeech(a); scene.phase = 'leaving'; scene.phaseAt = now; scene.age = 0;
          a.direction = -scene.direction; a.setState('walking', .9);
          if (scene.type === 'button') a.reactions.show('😇', 'prop');
        }
      } else if (scene.age >= .9) this.cancel('complete');
    }
    velocity(a, fallback) {
      if (!this.owns(a)) return fallback;
      const scene = this.active;
      if (scene.phase === 'approach') return U.clamp((scene.targetX - a.x) * 4, -a.speed, a.speed);
      return scene.phase === 'acting' ? 0 : a.direction * a.speed * .65;
    }
    crouch(p, amount) {
      p.y = amount; p.footLY = 54 - amount; p.footRY = 54 - amount;
      p.footLX = -24; p.footRX = 0;
    }
    reach(p, x, y, tilt, weight) {
      const rest = SvgRig.socketMatrix(p, 1, 'frontHand');
      SvgRig.reach(p, U.lerp(rest.e, x, weight), U.lerp(rest.f, y, weight), tilt);
    }
    pillowPose(a, t) {
      const p = a.animation.sample('sleeping', t, 0, a.seed, false);
      p.x = -30; p.y = 0; p.lean = 68; p.head = -42; p.scaleY = 1 + Math.sin(t * 1.3) * (a.reducedMotion ? .002 : .006);
      const head = SvgRig.socketMatrix(p, 1, 'headRest'); p.y += 217 - head.f;
      p.footLY = (66 - p.y) / p.scaleY - 12; p.footRY = p.footLY;
      return p;
    }
    pillowOffset(a) { return SvgRig.socketMatrix(this.pillowPose(a, 0), 1, 'headRest').e - 128; }
    applyPose(a, base) {
      if (!this.owns(a) || this.active.phase !== 'acting') return base;
      const scene = this.active, t = scene.age, smooth = (from, to) => U.smooth((t - from) / (to - from));
      let p = a.animation.sample('idle', this.manager.time, 0, a.seed, a.reducedMotion);
      const floorX = 128 + scene.offset;
      if (scene.type === 'mug') {
        const down = smooth(.55, 1.25), lift = smooth(1.25, 2.25), lower = smooth(3.65, 4.55), rise = smooth(4.55, 5.3);
        this.crouch(p, 48 * (down * (1 - lift) + lower * (1 - rise)));
        p.lean = 26 * (down * (1 - lift) + lower * (1 - rise));
        p.head = 8 * down * (1 - lift) - 5 * lift * (1 - lower); p.eye = t > 3 ? .7 : .25;
        if (t < 1.25) this.reach(p, floorX, 220, 0, down);
        else if (t < 3) {
          const tilt = -18 * lift + (a.reducedMotion ? 0 : Math.sin(t * 4) * 3 * lift);
          const mouth = SvgRig.socketMatrix(p, 1, 'mouth'), r = tilt * Math.PI / 180;
          const gripX = mouth.e + 20 * Math.cos(r) - 16 * Math.sin(r);
          const gripY = mouth.f + 20 * Math.sin(r) + 16 * Math.cos(r);
          SvgRig.reach(p, U.lerp(floorX, gripX, lift), U.lerp(220, gripY, lift), tilt);
        } else if (t < 4.55) {
          const settle = smooth(3, 3.4), mouth = SvgRig.socketMatrix(p, 1, 'mouth');
          const chestX = U.lerp(mouth.e + 24, 169, settle), chestY = U.lerp(mouth.f + 9, 157, settle);
          SvgRig.reach(p, U.lerp(chestX, floorX, lower), U.lerp(chestY, 220, lower), -18 * (1 - settle));
        } else this.reach(p, floorX, 220, 0, 1 - rise);
      } else if (scene.type === 'button') {
        const down = smooth(.8, 1.6), release = smooth(2.2, 3.2);
        const press = smooth(1.6, 1.9) * (1 - smooth(2.05, 2.3));
        this.crouch(p, 51 * down * (1 - release)); p.head = 12 * (1 - release); p.eye = .6;
        p.lean = 26 * down * (1 - release);
        p.gaze = t < 2.3 ? .7 : -.75; p.tail = t < 2.2 ? -.4 : .5;
        this.reach(p, floorX, 217 + press * 3, 0, down * (1 - release));
      } else {
        const arrange = smooth(0, .8), lie = smooth(1.5, 2.8), wake = smooth(8.7, 10.1);
        this.crouch(p, 54 * arrange * (1 - lie)); p.head = 8; p.eye = .5;
        this.reach(p, floorX - 40, 219, 0, arrange * (1 - lie));
        const sleep = this.pillowPose(a, this.manager.time), blend = lie * (1 - wake);
        for (const key of Object.keys(p)) p[key] = U.lerp(p[key], sleep[key], blend);
        if (wake > 0) { const rest = a.animation.sample('idle', this.manager.time, 0, a.seed, a.reducedMotion); for (const key of Object.keys(p)) p[key] = U.lerp(p[key], rest[key], wake); }
      }
      if (a.messageSource === 'prop' && a.message && (scene.type !== 'pillow' || t < 2.8)) p.mouth = .2 + Math.abs(Math.sin(t * 10)) * .45;
      const blend = Math.min(U.smooth(t / .3), U.smooth((specs[scene.type].duration - t) / .3));
      for (const key of Object.keys(base)) base[key] = U.lerp(base[key], p[key], blend);
      return base;
    }
    render() {
      const scene = this.active; if (!scene) return;
      const m = this.manager, a = scene.owner, size = m.config.MASCOT_SIZE, scale = size / 256;
      const ground = m.height - m.config.GROUND_OFFSET - a.depth;
      const t = scene.age, held = scene.type === 'mug' && scene.phase === 'acting' && t >= 1.25 && t < 4.55;
      let matrix;
      if (held) {
        // Place the cup inside the articulated hand, behind the fingers.
        if (scene.group.parentNode !== a.rig.frontArm.end) a.rig.frontArm.end.insertBefore(scene.group, a.rig.frontArm.end.firstChild);
        matrix = new DOMMatrix().translate(4, 4);
      } else {
        if (scene.group.parentNode !== scene.svg) scene.svg.appendChild(scene.group);
        matrix = new DOMMatrix().translate(scene.propX, ground - (scene.type === 'mug' ? 16 * scale : 0)).scale(scene.direction * scale, scale);
      }
      scene.group.setAttribute('transform', matrix.toString());
      const fadeIn = U.smooth((m.time - scene.started) / .22), fadeOut = scene.phase === 'leaving' ? 1 - U.smooth(t / .65) : 1;
      scene.group.setAttribute('opacity', (fadeIn * fadeOut).toFixed(3));
      scene.svg.style.zIndex = String(102 + Math.round(m.config.WALK_AREA_HEIGHT - a.depth));
      if (scene.cap) {
        const press = scene.phase === 'acting' ? U.smooth((t - 1.6) / .3) * (1 - U.smooth((t - 2.05) / .25)) : 0;
        scene.cap.setAttribute('transform', 'translate(0 ' + (press * 3).toFixed(2) + ')');
        const flash = !a.reducedMotion && scene.phase === 'acting' && t > 1.9 && t < 2.45 ? Math.sin((t - 1.9) / .55 * Math.PI) : 0;
        scene.spark.setAttribute('opacity', flash.toFixed(3));
      }
      if (scene.cushion) {
        const press = scene.phase === 'acting' ? U.smooth(t / .8) * (1 - U.smooth((t - 1.2) / .5)) * .12 : 0;
        scene.cushion.setAttribute('transform', 'scale(1 ' + (1 - press).toFixed(3) + ')');
      }
    }
    clearSpeech(a) {
      if (a.messageSource !== 'prop') return;
      a.hideMessage();
    }
    cancelFor(a, reason) { if (this.owns(a)) this.cancel(reason); }
    cancel(reason) {
      const scene = this.active; if (!scene) return;
      this.active = null; scene.group.remove(); scene.svg.remove(); this.clearSpeech(scene.owner); this.schedule();
      if (reason !== 'complete') scene.owner.reactions.clear('prop');
      const a = scene.owner; a.interactionUntil = 0; a.interacting = false;
      if (!a.isRemoved && a.state !== 'despawning') {
        a.setState('idle', .7); a.animation.from = Object.assign({}, a.animation.pose); a.animation.blend = 0; a.nextDecision = this.manager.time + 1;
      }
      this.manager.emit('prop_end', { username: a.username, propType: scene.type, reason });
    }
  }
  window.PropController = PropController;
}());
