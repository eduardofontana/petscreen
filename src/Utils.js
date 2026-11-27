(function () {
  'use strict';
  const U = window.MascotUtils = {
    clamp: (n, a, b) => Math.max(a, Math.min(b, n)),
    lerp: (a, b, t) => a + (b - a) * t,
    random: (a, b) => a + Math.random() * (b - a),
    smooth: t => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); },
    text(value, max) {
      if (!Number.isFinite(max) || max <= 0) return '';
      let result = '', count = 0;
      for (const character of String(value)) { if (count++ >= max) break; result += character; }
      return result;
    },
    username(value) { return typeof value === 'string' ? U.text(value.trim(), 80) : ''; },
    hash(value) { let h = 2166136261; for (const c of value) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; },
    color(value) { return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null; },
    palette: ['#ff6978', '#5adbea', '#b491ff', '#8ce5a1', '#f6d66e', '#ffab68', '#ed8ccb', '#7daeff'],
    element(tag, cls, parent) { const el = document.createElement(tag); if (cls) el.className = cls; if (parent) parent.appendChild(el); return el; },
    svg(tag, attrs, parent) { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v); if (parent) parent.appendChild(el); return el; }
  };
}());
