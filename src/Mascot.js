(function () {
  'use strict';
  const U = window.MascotUtils;
  const presets = {
    mischievous: [.85, .75, .7, .15], mysterious: [.6, .35, .25, .6],
    hyperactive: [.7, 1, .8, .05], curious: [1, .65, .8, .25], lazy: [.3, .2, .4, 1]
  };
  class Mascot {
    constructor(manager, username, options) {
      this.manager = manager; this.username = username; this.seed = U.hash(username);
      this.color = U.color(options.color) || U.palette[this.seed % U.palette.length];
      this.role = typeof options.role === 'string' ? U.text(options.role, 40) : 'viewer';
      const traits = Object.hasOwn(presets, options.personality) ? presets[options.personality] : [Math.random(), Math.random(), Math.random(), Math.random()];
      this.personality = { curiosity: traits[0], energy: traits[1], sociability: traits[2], laziness: traits[3], movement: U.random(.4, 1), special: U.random(.1, .7) };
      this.x = U.clamp(Number.isFinite(options.x) ? options.x : U.random(manager.bounds().min, manager.bounds().max), manager.bounds().min, manager.bounds().max);
      this.depth = U.random(0, manager.config.WALK_AREA_HEIGHT); this.z = 0; this.vx = 0; this.vz = 0;
      this.direction = Math.random() < .5 ? -1 : 1; this.speed = U.random(manager.config.WALK_SPEED_MIN, manager.config.WALK_SPEED_MAX);
      this.grounded = true; this.state = 'spawning'; this.stateStart = manager.time; this.stateUntil = manager.time + .7;
      this.nextDecision = manager.time + U.random(1, 4); this.socialUntil = 0; this.lastActivity = manager.time;
      this.queue = []; this.chatUntil = 0; this.chatReady = 0; this.message = ''; this.interacting = false;
      this.followTarget = null; this.followUntil = 0; this.jumpPending = false; this.isRemoved = false;
      this.element = U.element('div', 'mascot', manager.stage);
      this.art = U.element('div', 'mascot-art', this.element); this.rig = new SvgRig(this.art);
      this.nameElement = U.element('div', 'mascot-name', this.element); this.nameElement.textContent = U.text(username, 22); this.nameElement.title = username;
      this.bubble = U.element('div', 'speech-bubble', this.element); this.bubble.setAttribute('role', 'status');
      this.speechText = U.element('span', 'speech-text', this.bubble);
      this.reactions = new MascotReaction(this);
      this.animation = new AnimationController(this.seed); this.animation.setState('spawning');
      this.setColor(this.color); this.setAccessory(options.accessory || 'none');
    }
    get reducedMotion() { return this.manager.reducedMotion && this.manager.config.RESPECT_REDUCED_MOTION; }
    setColor(color) { this.color = color; this.element.style.setProperty('--identity', color); return true; }
    setAccessory(accessory) { if (!['none', 'crown', 'halo', 'bow'].includes(accessory)) return false; this.accessory = accessory; this.rig.setAccessory(accessory, this.color); return true; }
    setState(state, duration) {
      if (this.isRemoved || this.state === 'despawning' || typeof state !== 'string' || !Object.hasOwn(MascotAnimations, state)) return false;
      if (state === 'jumping' && !this.grounded) return false;
      if (!this.grounded && state !== 'flying' && state !== 'jumping') { this.afterLanding = { state, duration }; return true; }
      const changed = this.state !== state;
      this.state = state; this.stateStart = this.manager.time;
      this.stateUntil = duration === Infinity ? Infinity : this.manager.time + (duration === undefined ? 3 : duration);
      this.animation.setState(state); this.followTarget = null;
      if (state !== 'jumping') this.jumpPending = false;
      if (!['sleeping', 'sitting', 'idle'].includes(state)) this.lastActivity = this.manager.time;
      if (state === 'jumping') this.jumpPending = true;
      if (state === 'flying') this.grounded = false;
      if (changed && !this.manager.props.owns(this) && ['confused', 'laughing'].includes(state) && Math.random() < .35) this.reactions.show(state === 'confused' ? '❓' : '😂', 'behavior');
      return true;
    }
    remove() {
      if (this.state === 'despawning') return;
      this.manager.props.cancelFor(this, 'removed');
      this.reactions.clear();
      this.queue.length = 0; this.hideMessage();
      this.state = 'despawning'; this.stateUntil = this.manager.time + .65; this.animation.setState('despawning');
    }
    say(message) {
      if (typeof message !== 'string' || this.state === 'despawning' || this.queue.length >= this.manager.config.CHAT_QUEUE_LIMIT) return false;
      const text = U.text(message, this.manager.config.CHAT_MAX_LENGTH);
      if (!text.trim()) return false;
      this.manager.props.cancelFor(this, 'message');
      this.reactions.clear('prop');
      this.queue.push(text); return true;
    }
    showMessage(message, duration, animate, source) {
      this.message = message; this.messageSource = source || 'chat';
      this.chatUntil = this.manager.time + duration;
      this.speechText.textContent = message; this.bubble.title = message;
      if (animate) this.setState('talking', duration);
      this.lastActivity = this.manager.time;
    }
    hideMessage() {
      this.message = ''; this.messageSource = ''; this.speechText.textContent = '';
      this.bubble.title = ''; this.bubbleMeasureText = null; this.bubble.classList.remove('visible');
    }
    update(dt) {
      const m = this.manager, now = m.time, c = m.config;
      this.interacting = now < (this.interactionUntil || 0);
      if (this.state === 'despawning' && now >= this.stateUntil) { m.dispose(this); return; }
      if (this.message && now >= this.chatUntil) { this.hideMessage(); this.interacting = false; this.chatReady = now + c.CHAT_COOLDOWN / 1000; }
      if (this.queue.length && !this.message && now >= this.chatReady && this.state !== 'spawning' && this.state !== 'despawning') {
        const message = this.queue.shift();
        this.showMessage(message, U.clamp(2 + Array.from(message).length * .055, 2, 9), true, 'chat');
      }
      if (!m.props.owns(this) && now >= this.stateUntil && !['despawning', 'jumping'].includes(this.state)) {
        if (this.state === 'flying' && !this.grounded) { /* Finish the physical landing before accepting the queued pose. */ }
        else if (!m.activeEvent) m.behavior.decide(this);
        else this.setState('idle', 1);
      }
      m.behavior.update(this, dt);
      let target = 0;
      if (this.state === 'walking') target = this.direction * this.speed;
      if (this.state === 'running') target = this.direction * c.RUN_SPEED;
      if (this.state === 'flying' && now < this.stateUntil - .7) target = this.direction * this.speed * .7;
      target = m.props.velocity(this, target);
      if (this.followTarget && now < this.followUntil) {
        const other = m.get(this.followTarget);
        if (other && Math.abs(other.x - this.x) > c.MASCOT_SIZE * .65) { this.direction = Math.sign(other.x - this.x); target = this.direction * this.speed; }
      }
      this.vx += (target - this.vx) * (1 - Math.exp(-dt * 6)); this.x += this.vx * dt;
      const bounds = m.bounds();
      if (this.x <= bounds.min) { this.x = bounds.min; this.direction = 1; this.vx = Math.max(0, this.vx); }
      if (this.x >= bounds.max) { this.x = bounds.max; this.direction = -1; this.vx = Math.min(0, this.vx); }
      if (this.jumpPending && this.grounded && now - this.stateStart >= .15) { this.vz = c.JUMP_FORCE; this.grounded = false; this.jumpPending = false; }
      if (this.state === 'flying' && now < this.stateUntil - .8) {
        const altitude = Math.min(70, Math.max(0, m.height - c.MASCOT_SIZE - c.GROUND_OFFSET - this.depth - 10));
        this.z += (altitude + Math.sin(now * 2 + this.seed) * Math.min(4, altitude) - this.z) * (1 - Math.exp(-dt * 3)); this.vz = 0;
      } else if (!this.grounded) {
        this.vz -= c.GRAVITY * dt; this.z += this.vz * dt;
        const ceiling = Math.max(0, m.height - c.MASCOT_SIZE - c.GROUND_OFFSET - this.depth);
        if (this.z > ceiling) { this.z = ceiling; this.vz = Math.min(0, this.vz); }
        if (this.z <= 0) {
          this.z = 0; this.vz = 0; this.grounded = true;
          if (this.state === 'jumping' || this.state === 'flying') this.setState('idle', .7);
          if (this.afterLanding) { const action = this.afterLanding; this.afterLanding = null; this.setState(action.state, action.duration); }
        }
      }
      if (this.state === 'jumping' && this.grounded && !this.jumpPending && now > this.stateStart + .2) this.setState('idle', .7);
      const pose = m.props.applyPose(this, this.animation.update(dt, this));
      this.rig.render(pose, m.time + this.seed % 10, this.direction);
      this.render();
    }
    render() {
      const m = this.manager, c = m.config, size = c.MASCOT_SIZE;
      const y = m.height - c.GROUND_OFFSET - this.depth - size * 236 / 256 - this.z;
      this.element.style.width = size + 'px'; this.element.style.height = size + 'px';
      this.element.style.transform = 'translate(' + (this.x - size / 2).toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
      this.element.style.zIndex = String(100 + Math.round(c.WALK_AREA_HEIGHT - this.depth));
      const glow = c.ENABLE_GLOW ? c.GLOW_INTENSITY * (m.items.size > 30 ? .35 : m.items.size > 15 ? .6 : 1) : 0;
      const rgb = [1, 3, 5].map(i => parseInt(this.color.slice(i, i + 2), 16));
      this.art.style.filter = glow > 0 ? 'drop-shadow(0 0 ' + (2 + glow * 5) + 'px rgba(' + rgb.join(',') + ',' + (glow * .75).toFixed(2) + '))' : 'none';
      const show = c.SHOW_NAMES && (c.NAMES_MODE === 'always' || !!this.message || this.interacting);
      this.nameElement.style.display = show ? '' : 'none'; this.nameElement.style.fontSize = U.clamp(size * .115, 10, 14) + 'px';
      this.reactions.render();
      this.rig.setDebug(c.DEBUG_MODE);
    }
    destroy() { this.isRemoved = true; this.queue.length = 0; this.followTarget = null; this.reactions.clear(); this.rig.destroy(); this.element.remove(); }
  }
  window.Mascot = Mascot;
}());
