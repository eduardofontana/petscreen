(function () {
  'use strict';
  const U = window.MascotUtils;
  const actions = { jump: ['jumping', 1.1], walk: ['walking', 5], run: ['running', 2.5], sit: ['sitting', 8], sleep: ['sleeping', Infinity], wake: ['idle', 2], dance: ['dancing', 4], fly: ['flying', 5], laugh: ['laughing', 3] };
  class MascotManager extends EventTarget {
    constructor(stage, config) {
      super(); this.stage = stage; this.config = Object.assign({}, MASCOT_DEFAULTS); this.items = new Map();
      this.time = 0; this.paused = false; this.hidden = document.hidden; this.lastFrame = 0; this.fps = 60; this.accumulator = 0;
      this.particles = []; this.scheduled = []; this.activeEvent = null; this.disposed = false;
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.obsVisible = true; this.obsActive = true;
      this.behavior = new BehaviorController(this); this.setConfig(config || {}); this.resize();
      this.props = new PropController(this);
      this.onResize = () => this.resize(); this.observer = new ResizeObserver(this.onResize); this.observer.observe(stage);
      this.onVisibility = () => { this.hidden = document.hidden || !this.obsVisible || !this.obsActive; this.lastFrame = 0; };
      this.onObsVisibility = e => { if (e.detail && typeof e.detail.visible === 'boolean') this.obsVisible = e.detail.visible; this.onVisibility(); };
      this.onObsActive = e => { if (e.detail && typeof e.detail.active === 'boolean') this.obsActive = e.detail.active; this.onVisibility(); };
      document.addEventListener('visibilitychange', this.onVisibility); window.addEventListener('obsSourceVisibleChanged', this.onObsVisibility);
      window.addEventListener('obsSourceActiveChanged', this.onObsActive);
      this.tick = stamp => {
        if (this.disposed) return;
        const elapsed = this.lastFrame ? (stamp - this.lastFrame) / 1000 : 0; this.lastFrame = stamp;
        if (!this.paused && !this.hidden && elapsed > 0) {
          this.fps += (1 / elapsed - this.fps) * .04; this.accumulator += elapsed;
          if (this.accumulator >= 1 / this.config.TARGET_FPS - .001) { this.update(Math.min(this.accumulator, .1)); this.accumulator = 0; }
        } else this.accumulator = 0;
        if (!this.disposed) this.frame = requestAnimationFrame(this.tick);
      };
      this.frame = requestAnimationFrame(this.tick);
    }
    resize() { this.width = this.stage.clientWidth; this.height = this.stage.clientHeight; for (const a of this.items.values()) { const b = this.bounds(); a.x = U.clamp(a.x, b.min, b.max); a.depth = Math.min(a.depth, this.config.WALK_AREA_HEIGHT); a.render(); } this.props?.resize(); this.layoutLabels(); }
    bounds() { const margin = Math.min(this.width / 2, this.config.EDGE_MARGIN + this.config.MASCOT_SIZE / 2); return { min: margin, max: Math.max(margin, this.width - margin) }; }
    emit(name, detail) { this.dispatchEvent(new CustomEvent(name, { detail })); }
    spawn(username, options) {
      if (this.disposed) return null;
      username = U.username(username); options = options && typeof options === 'object' ? options : {};
      if (!username) return null; if (this.items.has(username)) return this.items.get(username);
      if (this.items.size >= this.config.MAX_MASCOTS) return null;
      const a = new Mascot(this, username, options); this.items.set(username, a); a.render(); this.emit('spawn', { username }); return a;
    }
    get(username) { return this.items.get(U.username(username)) || null; }
    getAll() { return Array.from(this.items.values()); }
    remove(username) { const a = this.get(username); if (!a) return false; a.remove(); return true; }
    dispose(a) { this.props.cancelFor(a, 'removed'); a.destroy(); this.items.delete(a.username); this.emit('remove', { username: a.username }); }
    say(username, message) { const a = this.get(username); return !!a && a.say(message); }
    emote(username, emotion) {
      const a = this.get(username); if (!a || typeof emotion !== 'string') return false;
      const state = Object.hasOwn(MascotStates, emotion) ? MascotStates[emotion] : emotion;
      if (!Object.hasOwn(MascotAnimations, state) || ['spawning', 'despawning'].includes(state)) return false;
      this.props.cancelFor(a, 'command');
      return a.setState(state, state === 'sleeping' ? Infinity : 3);
    }
    setColor(username, color) { const a = this.get(username), valid = U.color(color); if (!a || !valid) return false; a.setColor(valid); a.setAccessory(a.accessory); return true; }
    setAccessory(username, accessory) { const a = this.get(username); return !!a && a.setAccessory(accessory); }
    interact(username, propType) { return this.props.start(this.get(username), propType, false); }
    react(username, emoji) { const a = this.get(username); if (!a || !a.reactions.show(emoji, 'manual')) return false; this.layoutLabels(); return true; }
    clear() { this.props.cancel('clear'); this.props.schedule(); for (const a of this.getAll()) this.dispose(a); this.activeEvent = null; this.scheduled.length = 0; this.clearParticles(); }
    pause() { this.paused = true; }
    resume() { this.paused = false; this.lastFrame = 0; }
    setConfig(options) {
      if (this.disposed || !options || typeof options !== 'object') return false;
      const ranges = {
        MAX_MASCOTS: [1, 50], DEMO_MASCOT_COUNT: [0, 50], MASCOT_SIZE: [32, 256], GROUND_OFFSET: [0, 200], EDGE_MARGIN: [0, 200], WALK_AREA_HEIGHT: [0, 100],
        WALK_SPEED_MIN: [1, 300], WALK_SPEED_MAX: [1, 300], RUN_SPEED: [1, 500], GRAVITY: [50, 2500], JUMP_FORCE: [10, 800], ANIMATION_SPEED: [.1, 3], TARGET_FPS: [15, 60],
        GLOW_INTENSITY: [0, 1], CHAT_MAX_LENGTH: [1, 500], CHAT_COOLDOWN: [0, 60000], CHAT_QUEUE_LIMIT: [1, 20], MAX_VISIBLE_BUBBLES: [0, 10], MAX_PARTICLES: [0, 100],
        IDLE_TIME_MIN: [100, 60000], IDLE_TIME_MAX: [100, 60000], DEMO_CHAT_INTERVAL_MIN: [1000, 300000], DEMO_CHAT_INTERVAL_MAX: [1000, 300000], EVENT_DURATION: [500, 120000],
        PROP_INTERVAL_MIN: [1000, 300000], PROP_INTERVAL_MAX: [1000, 300000]
      };
      for (const [key, value] of Object.entries(options)) {
        if (!Object.hasOwn(MASCOT_DEFAULTS, key)) continue;
        if (Object.hasOwn(ranges, key) && typeof value === 'number' && Number.isFinite(value)) this.config[key] = U.clamp(value, ...ranges[key]);
        else if (typeof MASCOT_DEFAULTS[key] === 'boolean' && typeof value === 'boolean') this.config[key] = value;
        else if (key === 'NAMES_MODE' && ['always', 'interactions'].includes(value)) this.config[key] = value;
      }
      for (const key of ['MAX_MASCOTS', 'DEMO_MASCOT_COUNT', 'CHAT_QUEUE_LIMIT', 'CHAT_MAX_LENGTH', 'MAX_VISIBLE_BUBBLES', 'MAX_PARTICLES']) this.config[key] = Math.floor(this.config[key]);
      this.config.WALK_SPEED_MAX = Math.max(this.config.WALK_SPEED_MIN, this.config.WALK_SPEED_MAX);
      this.config.IDLE_TIME_MAX = Math.max(this.config.IDLE_TIME_MIN, this.config.IDLE_TIME_MAX);
      this.config.DEMO_CHAT_INTERVAL_MAX = Math.max(this.config.DEMO_CHAT_INTERVAL_MIN, this.config.DEMO_CHAT_INTERVAL_MAX);
      this.config.PROP_INTERVAL_MAX = Math.max(this.config.PROP_INTERVAL_MIN, this.config.PROP_INTERVAL_MAX);
      if (this.props && !this.config.ENABLE_PROPS) this.props.cancel('disabled');
      if (this.items) for (const a of this.items.values()) { a.speed = U.clamp(a.speed, this.config.WALK_SPEED_MIN, this.config.WALK_SPEED_MAX); a.depth = Math.min(a.depth, this.config.WALK_AREA_HEIGHT); if (!this.config.SHOW_REACTIONS) a.reactions.clear(); }
      if (this.width !== undefined) this.resize(); return true;
    }
    triggerEvent(name, options) {
      if (!['dance_party', 'mass_jump', 'chaos_mode', 'sleep_mode', 'celebration'].includes(name)) return false;
      this.props.cancel('event');
      options = options && typeof options === 'object' ? options : {};
      const duration = Number.isFinite(options.duration) ? U.clamp(options.duration, 500, 120000) / 1000 : this.config.EVENT_DURATION / 1000;
      this.activeEvent = { name, until: this.time + duration }; this.scheduled.length = 0;
      this.getAll().forEach((a, index) => this.scheduled.push({ at: this.time + Math.min(index * .055, duration * .4), username: a.username, event: name }));
      this.emit('collective_event', { name, duration }); return true;
    }
    update(dt) {
      this.time += dt;
      if (this.activeEvent && this.time >= this.activeEvent.until) {
        this.activeEvent = null; this.scheduled.length = 0;
        for (const a of this.items.values()) if (a.state !== 'despawning') { a.setState('idle', U.random(1, 3)); a.nextDecision = this.time + U.random(1, 3); }
      }
      for (let i = this.scheduled.length - 1; i >= 0; i--) {
        const action = this.scheduled[i]; if (action.at > this.time) continue; this.scheduled.splice(i, 1);
        const a = this.get(action.username); if (!a || a.state === 'spawning' || a.state === 'despawning') continue;
        const remaining = this.activeEvent ? this.activeEvent.until - this.time : 2;
        if (action.event === 'dance_party') a.setState('dancing', remaining);
        if (action.event === 'sleep_mode') a.setState('sleeping', remaining);
        if (action.event === 'mass_jump') a.setState('jumping', 1);
        if (action.event === 'chaos_mode') { a.setState(Math.random() < .35 ? 'jumping' : 'running', U.random(1, 2)); this.scheduled.push({ at: this.time + U.random(1.5, 2.5), username: a.username, event: action.event }); }
        if (action.event === 'celebration') { a.setState('laughing', Math.min(3, remaining)); this.burst(a); }
      }
      this.props.update(dt);
      for (const a of this.items.values()) a.update(dt);
      this.behavior.social(); this.separate(); this.layoutLabels(); this.updateParticles(dt);
      this.props.render();
      if (this.onUpdate) this.onUpdate(dt);
    }
    separate() {
      const list = this.getAll(), distance = this.config.MASCOT_SIZE * .31, b = this.bounds();
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], d = list[j];
        if (this.props.owns(a) || this.props.owns(d)) continue;
        if (Math.abs(a.depth - d.depth) > 12 || Math.abs(a.z - d.z) > 15) continue;
        const dx = d.x - a.x;
        if (Math.abs(dx) < distance) { const shift = (distance - Math.abs(dx)) * .08 * (dx >= 0 ? 1 : -1); a.x = U.clamp(a.x - shift, b.min, b.max); d.x = U.clamp(d.x + shift, b.min, b.max); }
      }
    }
    layoutLabels() {
      const c = this.config, size = c.MASCOT_SIZE, names = [], bubbles = [];
      const labelHeight = Math.ceil(U.clamp(size * .115, 10, 14) * 1.2), labelStep = labelHeight + 2;
      for (const a of [...this.items.values()].sort((a, b) => a.x - b.x)) {
        const originY = this.height - c.GROUND_OFFSET - a.depth - size * 236 / 256 - a.z;
        if (c.SHOW_NAMES && a.nameElement.style.display !== 'none') {
          const nameWidth = Math.min(160, Array.from(a.username).length * 7 + 14);
          const left = U.clamp(a.x - nameWidth / 2, 2, Math.max(2, this.width - nameWidth - 2));
          let lane = 0, nameY;
          for (; lane < 3; lane++) {
            nameY = Math.min(this.height - labelHeight - 2, this.height - c.GROUND_OFFSET - a.depth - a.z + 2 + lane * labelStep);
            if (lane && c.GROUND_OFFSET + a.depth < lane * labelStep + labelHeight + 2) continue;
            if (!names.some(n => left < n.right + 3 && left + nameWidth + 3 > n.left && nameY < n.y + labelHeight && nameY + labelHeight > n.y)) break;
          }
          if (lane < 3) names.push({ left, right: left + nameWidth, y: nameY });
          a.nameElement.style.left = (left - a.x + size / 2) + 'px'; a.nameElement.style.width = nameWidth + 'px';
          a.nameElement.style.top = (nameY - originY) + 'px';
          // In crowded overlays hide labels which cannot fit below their character.
          a.nameElement.style.visibility = lane >= 3 ? 'hidden' : '';
        }
        let visible = !!a.message && c.SHOW_SPEECH_BUBBLES && bubbles.length < c.MAX_VISIBLE_BUBBLES;
        const w = Math.min(200, this.width - 12), bx = U.clamp(a.x - w / 2, 6, Math.max(6, this.width - w - 6));
        a.bubble.style.width = w + 'px';
        // Measure only on new content or a changed wrapping width, never every
        // frame. Short captions can then coexist with an emoji in a low source.
        if (a.message && (a.bubbleMeasureText !== a.message || a.bubbleMeasureWidth !== w)) {
          a.bubbleHeight = a.bubble.offsetHeight; a.bubbleMeasureText = a.message; a.bubbleMeasureWidth = w;
        }
        const height = a.bubbleHeight || 104;
        let by = originY + size * .14;
        const reaction = a.reactions.rect;
        if (reaction && bx < reaction.right + 6 && bx + w + 6 > reaction.left) by = Math.min(by, reaction.top - 12);
        by = Math.min(by, this.height - 6);
        a.bubble.style.bottom = (originY + size - by) + 'px';
        if (bubbles.some(r => bx < r.x + r.width + 6 && bx + w + 6 > r.x && by > r.top - 6 && by - height < r.bottom + 6) || by - height < 6 || w < 24) visible = false;
        if (visible) bubbles.push({ x: bx, width: w, top: by - height, bottom: by });
        a.bubble.style.left = (bx - a.x + size / 2) + 'px';
        a.bubble.style.setProperty('--tip-left', U.clamp(a.x - bx, 12, w - 12) + 'px');
        a.bubble.classList.toggle('visible', visible);
      }
    }
    burst(a) {
      if (a.reducedMotion) return;
      for (let i = 0; i < 6 && this.particles.length < this.config.MAX_PARTICLES; i++) {
        const el = U.element('i', 'particle', this.stage); el.style.background = a.color;
        this.particles.push({ el, x: a.x, y: this.height - this.config.GROUND_OFFSET - a.depth - this.config.MASCOT_SIZE * .5, vx: U.random(-50, 50), vy: U.random(-110, -40), age: 0 });
      }
    }
    updateParticles(dt) { for (let i = this.particles.length - 1; i >= 0; i--) { const p = this.particles[i]; p.age += dt; if (p.age > 1.2) { p.el.remove(); this.particles.splice(i, 1); continue; } p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) rotate(' + p.age * 180 + 'deg)'; p.el.style.opacity = 1 - p.age / 1.2; } }
    clearParticles() { for (const p of this.particles) p.el.remove(); this.particles.length = 0; }
    destroy() {
      if (this.disposed) return;
      this.disposed = true; cancelAnimationFrame(this.frame); this.clear(); this.observer.disconnect();
      document.removeEventListener('visibilitychange', this.onVisibility);
      window.removeEventListener('obsSourceVisibleChanged', this.onObsVisibility);
      window.removeEventListener('obsSourceActiveChanged', this.onObsActive);
      if (this.onPageHide) window.removeEventListener('pagehide', this.onPageHide);
      this.onPageHide = null; this.onUpdate = null;
    }
  }
  for (const [method, [state, duration]] of Object.entries(actions)) MascotManager.prototype[method] = function (username) { const a = this.get(username); if (!a || (state === 'jumping' && !a.grounded)) return false; this.props.cancelFor(a, 'command'); return a.setState(state, duration); };
  window.MascotManager = MascotManager;
}());
