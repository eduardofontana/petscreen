(function () {
  'use strict';
  const U = window.MascotUtils;
  const labels = Object.freeze({ '🙄': 'Que tédio', '😈': 'Travessura', '😇': 'Não fui eu', '😴': 'Sono', '💤': 'Descansando', '❓': 'Confusão', '😂': 'Risada' });
  class MascotReaction {
    constructor(mascot) {
      this.mascot = mascot; this.active = null; this.readyAt = 0; this.rect = null;
      this.element = U.element('div', 'mascot-reaction', mascot.element);
      this.element.setAttribute('role', 'img'); this.element.setAttribute('aria-hidden', 'true');
      this.element.hidden = true;
    }
    static get emojis() { return Object.keys(labels); }
    show(emoji, source) {
      const a = this.mascot, now = a.manager.time;
      if (typeof emoji !== 'string' || !Object.hasOwn(labels, emoji) || !a.manager.config.SHOW_REACTIONS || a.isRemoved || a.state === 'despawning') return false;
      if (source === 'behavior' && (this.active || now < this.readyAt)) return false;
      this.active = { emoji, source: source || 'manual', started: now, until: now + 2 };
      this.readyAt = now + 12;
      this.element.textContent = emoji; this.element.setAttribute('aria-label', labels[emoji]);
      this.render(); return true;
    }
    clear(source) {
      if (source && this.active?.source !== source) return;
      if (!this.active && !this.rect && this.element.hidden) return;
      this.active = null; this.rect = null; this.element.hidden = true;
      this.element.textContent = ''; this.element.setAttribute('aria-hidden', 'true');
    }
    render() {
      const a = this.mascot, m = a.manager, r = this.active, now = m.time;
      if (!r || !m.config.SHOW_REACTIONS || now >= r.until || a.isRemoved || a.state === 'despawning') { this.clear(); return; }
      const size = m.config.MASCOT_SIZE, scale = size / 256;
      const originX = a.x - size / 2, originY = m.height - m.config.GROUND_OFFSET - a.depth - size * 236 / 256 - a.z;
      const head = a.rig.getSocketTransform('headRoot');
      const center = new DOMPoint(25, -2).matrixTransform(head);
      // Use transformed head bounds, including both horns, so a lying or tilted
      // head has its own anchor instead of a fixed offset from the standing rig.
      const headTop = Math.min(...[[-30,-49],[96,-49],[-30,26],[96,26]].map(([x,y]) => new DOMPoint(x,y).matrixTransform(head).y));
      const fontSize = U.clamp(size * .25, 18, 32), box = fontSize + 8, age = now - r.started;
      const rise = a.reducedMotion ? 0 : Math.min(1, age / 2) * 6;
      const left = U.clamp(originX + center.x * scale - box / 2, 6, Math.max(6, m.width - box - 6));
      const top = originY + headTop * scale - box - 4 - rise;
      if (top < 6 || top + box > m.height - 6 || m.width < box + 12) {
        this.rect = null; this.element.hidden = true; this.element.setAttribute('aria-hidden', 'true'); return;
      }
      this.rect = { left, top, right: left + box, bottom: top + box };
      this.element.hidden = false; this.element.setAttribute('aria-hidden', 'false');
      this.element.style.fontSize = fontSize + 'px'; this.element.style.width = this.element.style.height = box + 'px';
      this.element.style.transform = 'translate(' + (left - originX).toFixed(2) + 'px,' + (top - originY).toFixed(2) + 'px)';
      this.element.style.opacity = (U.smooth(age / .18) * U.smooth((r.until - now) / .18)).toFixed(3);
    }
  }
  window.MascotReaction = MascotReaction;
}());
