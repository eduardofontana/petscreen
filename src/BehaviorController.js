(function () {
  'use strict';
  const U = window.MascotUtils;
  class BehaviorController {
    constructor(manager) { this.manager = manager; this.nextSocial = 0; }
    update(a) {
      const m = this.manager, c = m.config, t = m.time;
      if (m.props.owns(a) || m.activeEvent || a.message || t < a.stateUntil || t < a.nextDecision || a.state === 'despawning' || !a.grounded) return;
      this.decide(a);
    }
    decide(a) {
      const m = this.manager, c = m.config, p = a.personality, r = Math.random();
      if (m.props.owns(a)) return;
      a.nextDecision = m.time + U.random(2, 6);
      if (c.ENABLE_RANDOM_SLEEP && m.time - a.lastActivity > 20 && r < .2 + p.laziness * .35) a.setState('sleeping', U.random(12, 24));
      else if (r < .12 + p.laziness * .15) a.setState('sitting', U.random(4, 10));
      else if (c.ENABLE_RANDOM_JUMPS && r > .94 - p.special * .05) a.setState('jumping', 1.2);
      else if (c.ENABLE_RANDOM_FLIGHT && r > .90) a.setState('flying', 4);
      else if (r > .87 && p.energy > .55) a.setState('running', U.random(1.2, 2.8));
      else if (r > .83 && p.special > .4) a.setState('dancing', U.random(2, 4));
      else if (r > .72) a.setState('confused', 2.4);
      else if (r < .7) { if (Math.random() < .3) a.direction *= -1; a.setState('walking', U.random(3, 8) * (.6 + p.movement)); }
      else a.setState('idle', U.random(c.IDLE_TIME_MIN, c.IDLE_TIME_MAX) / 1000);
    }
    social() {
      const m = this.manager, c = m.config;
      if (!c.ENABLE_SOCIAL_INTERACTIONS || m.time < this.nextSocial || m.activeEvent) return;
      this.nextSocial = m.time + .5;
      const list = m.getAll();
      for (let i = 0; i < list.length; i++) {
        const a = list[i]; if (m.props.owns(a) || a.socialUntil > m.time || a.message || !a.grounded || ['spawning', 'despawning'].includes(a.state)) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (m.props.owns(b) || b.socialUntil > m.time || b.message || !b.grounded || ['spawning', 'despawning'].includes(b.state) || Math.abs(a.x - b.x) > c.MASCOT_SIZE * .85) continue;
          if (Math.random() > .12 + a.personality.sociability * .3) continue;
          a.socialUntil = b.socialUntil = m.time + U.random(12, 24);
          a.direction = a.x < b.x ? 1 : -1; b.direction = -a.direction;
          a.interacting = b.interacting = true;
          a.interactionUntil = b.interactionUntil = m.time + 3;
          const r = Math.random();
          if (r < .2) { a.setState('walking', 3); a.followTarget = b.username; a.followUntil = m.time + 3; b.setState('walking', 3); b.direction = a.direction; }
          else if (r < .4) { a.setState('angry', 2); b.setState('confused', 2); }
          else if (r < .6 && c.ENABLE_RANDOM_JUMPS) { a.setState('jumping', 1); b.setState('sitting', 3); }
          else if (r < .8) { a.say('Estou de olho…'); b.say('Não fui eu.'); }
          else { a.setState('idle', 2); b.setState('confused', 2); }
          break;
        }
      }
    }
  }
  window.BehaviorController = BehaviorController;
}());
