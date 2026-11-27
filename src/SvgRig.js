(function () {
  'use strict';
  const U = window.MascotUtils, S = U.svg;
  const attributes = new WeakMap();
  function set(el, key, value) { let cache = attributes.get(el); if (!cache) { cache = Object.create(null); attributes.set(el, cache); } if (cache[key] !== value) { el.setAttribute(key, value); cache[key] = value; } }
  let serial = 0;
  /* Official artwork is the supplied rig sheet. These are original vector paths,
     shared by every instance; no embedded raster images or external references. */
  const shapes = Object.freeze({
    torso: 'M-13 7 C-29 3-27-17-21-33 C-16-48-12-60-14-76 L4-77 C-1-58 5-42 9-23 C15-5 9 8-13 7Z',
    head: 'M-21-10 L-23-44 L-7-21 L9-25 L9-49 L25-26 C54-31 87-23 91-6 C96 14 70 23 36 23 L5 23 C-18 22-30 9-21-10Z',
    jaw: 'M-7 0 C11 4 28 3 48-1 L63 7 L45 9 L43 16 L34 10 L27 18 L22 8 L1 7Z',
    eye: 'M-4-6 Q17-13 39-7 C40 20 0 22-4-6Z',
    upperArm: 'M-5 0 C-7 7-5 20-4 28 Q0 34 4 28 C5 18 6 6 5 0 Q0-6-5 0Z',
    forearm: 'M-4 0 C-7 10-5 21-3 28 Q1 32 5 27 L4 0Z',
    hand: 'M-4-3 C5-5 15 0 16 10 L12 6 L14 15 Q10 12 8 7 L9 18 Q4 14 3 8 L3 16 Q-3 12-4 4Z',
    thigh: 'M-6 0 C-9 8-6 24-5 31 Q0 36 6 31 L6 0 Q0-5-6 0Z',
    shin: 'M-5-1 L-5 30 Q0 35 5 30 L5 0Z',
    foot: 'M-5-4 Q4-4 11-1 Q24 0 29 8 L18 4 L25 11 L14 7 L19 12 Q6 9-5 8Z',
    wing: 'M0 0 C-17-13-36-31-40-57 Q-71-65-96-43 Q-65-49-57-20 Q-40-35-29-12 Q-15-22 0 0Z',
    accessoryCrown: 'M-16-48 L-21-65 L-7-58 L0-72 L8-58 L22-65 L17-48Z',
    accessoryHalo: 'M-23-61 A23 6 0 1 0 23-61 A23 6 0 1 0-23-61'
  });
  class SvgRig {
    constructor(parent, options) {
      this.id = 'rig-' + (++serial); this.nodes = {}; this.debug = false;
      this.svg = S('svg', { viewBox: '0 0 256 256', class: 'mascot-svg', 'aria-hidden': 'true' }, parent);
      const defs = S('defs', {}, this.svg);
      const outline = S('filter', { id: this.id + '-outline', filterUnits: 'userSpaceOnUse', x: '-4', y: '-4', width: '264', height: '264', 'color-interpolation-filters': 'sRGB' }, defs);
      S('feMorphology', { in: 'SourceAlpha', operator: 'dilate', radius: '2.2', result: 'expanded' }, outline);
      S('feFlood', { 'flood-color': '#fff', 'flood-opacity': '.9', result: 'white' }, outline);
      S('feComposite', { in: 'white', in2: 'expanded', operator: 'in', result: 'border' }, outline);
      const merge = S('feMerge', {}, outline); S('feMergeNode', { in: 'border' }, merge); S('feMergeNode', { in: 'SourceGraphic' }, merge);
      const clip = S('clipPath', { id: this.id + '-eye' }, defs); S('path', { d: shapes.eye }, clip);
      this.world = S('g', {}, this.svg);
      this.body = S('g', { fill: '#101112', filter: 'url(#' + this.id + '-outline)' }, this.world);
      this.pelvis = this.group('pelvis', this.body);
      this.tail = S('path', { fill: 'none', stroke: '#101112', 'stroke-width': '7.5', 'stroke-linecap': 'round' }, this.pelvis);
      this.tailTip = S('path', { d: 'M0 0 L-12 22 L0 17 L12 22Z' }, this.pelvis);
      this.wings = this.group('wings', this.pelvis);
      this.wingBack = this.group('wingBack', this.wings); this.path('wing', this.wingBack);
      this.wingFront = this.group('wingFront', this.wings); this.path('wing', this.wingFront);
      this.wingVeins = [];
      for (const wing of [this.wingBack, this.wingFront]) this.wingVeins.push(S('path', { d: 'M-2-2 Q-35-21-40-55 M-40-55 Q-52-36-57-22', fill: 'none', stroke: '#eee', 'stroke-width': '1.2' }, wing));
      this.backLeg = this.limb('backLeg', this.pelvis, true);
      this.torso = this.group('torso', this.pelvis);
      this.backArm = this.limb('backArm', this.torso, false);
      this.path('torso', this.torso);
      this.frontLeg = this.limb('frontLeg', this.pelvis, true);
      this.frontArm = this.limb('frontArm', this.torso, false);
      this.head = this.group('head', this.torso); this.path('head', this.head);
      this.jaw = this.group('jaw', this.head); this.path('jaw', this.jaw);
      this.eye = this.group('eye', this.head); this.path('eye', this.eye, { fill: '#fff' });
      const pupilClip = S('g', { 'clip-path': 'url(#' + this.id + '-eye)' }, this.eye);
      this.pupil = S('ellipse', { cx: '27', cy: '-3', rx: '4.8', ry: '8', fill: '#101112' }, pupilClip);
      this.lid = S('path', { fill: '#101112' }, this.eye);
      this.closedEye = S('path', { d: 'M-3 4 Q15 17 37 3', fill: 'none', stroke: '#fff', 'stroke-width': '2' }, this.head);
      this.accessory = this.group('accessory', this.head);
      this.debugLayer = S('g', { fill: '#ff6e99', stroke: '#fff', 'stroke-width': '1', display: 'none' }, this.world);
      this.render(SvgRig.rest(), 0, 1);
    }
    group(name, parent) { const g = S('g', { 'data-part': name }, parent); this.nodes[name] = g; return g; }
    path(shape, parent, attrs) { return S('path', Object.assign({ d: shapes[shape] }, attrs), parent); }
    limb(name, parent, leg) {
      const upper = this.group(name, parent); this.path(leg ? 'thigh' : 'upperArm', upper);
      const lower = this.group(name + 'Lower', upper); this.path(leg ? 'shin' : 'forearm', lower);
      const end = this.group(name + 'End', lower); this.path(leg ? 'foot' : 'hand', end);
      return { upper, lower, end, length: leg ? 31 : 28 };
    }
    static rest() { return { x: 0, y: 0, lean: 0, head: 0, armL: 10, elbowL: -6, armR: -8, elbowR: 10, handL: 0, handR: 0, footLX: -13, footLY: 54, footRX: 12, footRY: 54, eye: 0.15, gaze: 0, blink: 0, mouth: 0, tail: 0, wing: 0, wingOpen: 0, scaleX: 1, scaleY: 1, opacity: 1, rootY: 0 }; }
    static torsoMatrix(p) {
      return new DOMMatrix().translate(130 + p.x, 170 + p.y + p.rootY).scale(p.scaleX, p.scaleY).rotate(p.lean);
    }
    static socketMatrix(p, direction, socket) {
      let matrix = direction < 0 ? new DOMMatrix([-1, 0, 0, 1, 256, 0]) : new DOMMatrix();
      matrix = matrix.multiply(SvgRig.torsoMatrix(p));
      if (socket === 'frontHand') return matrix.translate(2, -48).rotate(p.armR).translate(0, 28).rotate(p.elbowR).translate(0, 28).rotate(p.handR).translate(4, 4);
      if (socket === 'mouth') return matrix.translate(-5, -78).rotate(p.head).translate(33, 27);
      if (socket === 'headRest') return matrix.translate(-5, -78).rotate(p.head).translate(42, 22);
      if (socket === 'headRoot') return matrix.translate(-5, -78).rotate(p.head);
      throw new Error('Unknown rig socket: ' + socket);
    }
    getSocketTransform(socket) { return SvgRig.socketMatrix(this.lastPose || SvgRig.rest(), this.lastDirection || 1, socket); }
    static reach(p, targetX, targetY, tilt) {
      // The grip is (4,4) inside the palm. Solve the wrist, then keep the prop
      // at the requested orientation independently of the elbow angle.
      const radians = tilt * Math.PI / 180;
      const wrist = new DOMPoint(targetX - 4 * Math.cos(radians) + 4 * Math.sin(radians), targetY - 4 * Math.sin(radians) - 4 * Math.cos(radians));
      const local = wrist.matrixTransform(SvgRig.torsoMatrix(p).inverse());
      const dx = local.x - 2, dy = local.y + 48, length = 28;
      const distance = U.clamp(Math.hypot(dx, dy), .1, length * 2 - .05);
      const upper = Math.atan2(-dx, dy) + Math.acos(distance / (length * 2));
      const lower = -2 * Math.acos(distance / (length * 2));
      p.armR = upper * 180 / Math.PI; p.elbowR = lower * 180 / Math.PI;
      p.handR = tilt - p.lean - p.armR - p.elbowR;
    }
    transform(el, x, y, angle, sx, sy) { set(el, 'transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + angle.toFixed(2) + ')' + (sx !== undefined ? ' scale(' + sx.toFixed(3) + ' ' + sy.toFixed(3) + ')' : '')); }
    leg(limb, hx, tx, ty, bend) {
      const l = 31, dx = tx - hx, d = U.clamp(Math.hypot(dx, ty), 1, 61.95);
      const a = Math.atan2(-dx, ty) + bend * Math.acos(d / (2 * l));
      const b = -bend * (Math.PI - Math.acos(U.clamp((2 * l * l - d * d) / (2 * l * l), -1, 1)));
      const deg = 180 / Math.PI;
      this.transform(limb.upper, hx, 0, a * deg); this.transform(limb.lower, 0, l, b * deg);
      this.transform(limb.end, 0, l, -(a + b) * deg);
    }
    arm(limb, x, y, a, b, hand) {
      this.transform(limb.upper, x, y, a); this.transform(limb.lower, 0, 28, b); this.transform(limb.end, 0, 28, hand);
    }
    render(p, time, direction) {
      if (!this.lastPose) this.lastPose = {};
      Object.assign(this.lastPose, p); this.lastDirection = direction;
      set(this.world, 'transform', direction < 0 ? 'translate(256 0) scale(-1 1)' : '');
      set(this.body, 'opacity', p.opacity.toFixed(3));
      this.transform(this.pelvis, 130 + p.x, 170 + p.y + p.rootY, 0, p.scaleX, p.scaleY);
      this.transform(this.torso, 0, 0, p.lean);
      this.transform(this.head, -5, -78, p.head);
      this.transform(this.jaw, 5, 20, p.mouth * 18);
      this.transform(this.eye, 18, -2, 0, 1, Math.max(0.03, 1 - p.blink));
      set(this.pupil, 'cx', (27 + p.gaze * 7).toFixed(2));
      set(this.lid, 'd', 'M-7-16 L44-16 L43 ' + (-8 + p.eye * 19).toFixed(2) + ' Q17 ' + (-8 + p.eye * 12).toFixed(2) + '-7-3Z');
      set(this.closedEye, 'display', p.blink > 0.9 ? '' : 'none');
      set(this.closedEye, 'transform', 'translate(18 -2)');
      this.arm(this.backArm, -8, -55, p.armL, p.elbowL, p.handL);
      this.arm(this.frontArm, 2, -48, p.armR, p.elbowR, p.handR);
      this.leg(this.backLeg, -7, p.footLX, p.footLY, 1);
      this.leg(this.frontLeg, 5, p.footRX, p.footRY, 1);
      const baseWave = Math.sin(time * 2.2 - .2) * 2;
      const middleWave = Math.sin(time * 2.2 - .9) * 4;
      const wave = Math.sin(time * 2.2 - 1.7) * 6, curl = p.tail;
      const endX = -77 + Math.sin(time * 1.5 - 1) * 8 + curl * 8;
      const endY = -113 + wave - curl * 9;
      this.tail.setAttribute('d', 'M-15-4 C-66 ' + (35 + baseWave).toFixed(2) + ' -97 ' + (-5 + middleWave).toFixed(2) + ' -68 ' + (-49 + middleWave).toFixed(2) + ' C' + (-46 + curl * 3).toFixed(2) + ' ' + (-82 + wave).toFixed(2) + ' ' + (endX + 24).toFixed(2) + ' ' + (endY + 29).toFixed(2) + ' ' + endX.toFixed(2) + ' ' + endY.toFixed(2));
      this.transform(this.tailTip, endX, endY, -35 + curl * 12 + wave);
      set(this.wings, 'display', p.wingOpen < 0.01 ? 'none' : '');
      this.transform(this.wingBack, -5, -49, -22 - p.wing * 16, Math.max(.05, p.wingOpen * .78), .82);
      this.transform(this.wingFront, -4, -45, 4 + p.wing * 20, Math.max(.05, p.wingOpen), 1);
      if (this.debug) this.drawDebug(p);
    }
    setAccessory(value, color) {
      this.accessory.replaceChildren();
      if (value === 'crown') this.path('accessoryCrown', this.accessory, { fill: color || '#f6d66e' });
      if (value === 'halo') this.path('accessoryHalo', this.accessory, { fill: 'none', stroke: color || '#f6d66e', 'stroke-width': '3' });
      if (value === 'bow') S('path', { d: 'M-12-9 L-27-18 L-27 1 L-12-7 L2-18 L2 1Z', fill: color || '#ed8ccb', transform: 'translate(1 -53)' }, this.accessory);
    }
    setDebug(enabled) { if (this.debug === !!enabled) return; this.debug = !!enabled; this.debugLayer.setAttribute('display', enabled ? '' : 'none'); if (!enabled) this.debugLayer.replaceChildren(); }
    drawDebug() {
      // Rebuilt only in the explicitly enabled inspector, never in the overlay.
      this.debugLayer.replaceChildren();
      const inverse = this.world.getCTM()?.inverse(); if (!inverse) return;
      const points = {};
      for (const name of ['pelvis', 'head', 'backLeg', 'backLegLower', 'backLegEnd', 'frontLeg', 'frontLegLower', 'frontLegEnd', 'backArm', 'backArmLower', 'backArmEnd', 'frontArm', 'frontArmLower', 'frontArmEnd']) {
        const matrix = inverse.multiply(this.nodes[name].getCTM()); points[name] = [matrix.e, matrix.f];
      }
      for (const chain of [['pelvis', 'head'], ['backLeg', 'backLegLower', 'backLegEnd'], ['frontLeg', 'frontLegLower', 'frontLegEnd'], ['backArm', 'backArmLower', 'backArmEnd'], ['frontArm', 'frontArmLower', 'frontArmEnd']]) {
        S('polyline', { points: chain.map(n => points[n].join(',')).join(' '), fill: 'none', stroke: '#ff6e99', 'stroke-width': '1', 'stroke-dasharray': '3 2' }, this.debugLayer);
      }
      for (const [x, y] of Object.values(points)) S('circle', { cx: x, cy: y, r: 2.5 }, this.debugLayer);
    }
    destroy() { this.svg.remove(); this.nodes = {}; }
  }
  window.SvgRig = SvgRig;
}());
