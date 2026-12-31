// Home panels: one web of points and threads drifts behind all six, and each
// panel is a window onto its part of it, so a disturbance in one carries into
// its neighbors. Threads part around the pointer and spring back. Adapted from
// the FiberField component on the production site.
//
// Decorative only: the canvases are aria-hidden and added here, so without JS
// the panels are simply plain. Reduced motion gets a single still frame.
(function () {
  'use strict';
  var panels = [].slice.call(document.querySelectorAll('.panel-grid .navigation-panel'));
  if (!panels.length || !('IntersectionObserver' in window)) return;
  var grid = panels[0].parentNode;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var RADIUS = 190, PUSH = 30;
  var views, nodes, links, raf = null, last = 0, clock = 0, visible = false;
  var origin = { x: 0, y: 0 };
  var ptr = { x: 0, y: 0, on: 0, power: 0 };

  function build() {
    var x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    views = panels.map(function (p) {
      var c = p.querySelector('.panel-field');
      if (!c) { c = document.createElement('canvas'); c.className = 'panel-field'; c.setAttribute('aria-hidden', 'true'); p.insertBefore(c, p.firstChild); }
      var v = { x: p.offsetLeft, y: p.offsetTop, w: p.clientWidth, h: p.clientHeight, c: c, ctx: c.getContext('2d'), dpr: dpr };
      c.width = Math.round(v.w * dpr); c.height = Math.round(v.h * dpr);
      x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); x1 = Math.max(x1, v.x + v.w); y1 = Math.max(y1, v.y + v.h);
      return v;
    });
    var W = x1 - x0, H = y1 - y0;
    origin.x = x0; origin.y = y0;
    views.forEach(function (v) { v.x -= x0; v.y -= y0; });
    var n = Math.max(50, Math.min(150, Math.round(W * H / 5200)));
    var cols = Math.max(3, Math.round(Math.sqrt(n * W / H))), rows = Math.max(3, Math.round(n / cols));
    var cw = W / cols, ch = H / rows, r, c, i, j;
    nodes = []; links = [];
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) nodes.push({
      bx: (c + .5 + (Math.random() - .5) * .85) * cw, by: (r + .5 + (Math.random() - .5) * .85) * ch,
      amp: 4 + Math.random() * 9, f1: .00018 + Math.random() * .0003, f2: .00014 + Math.random() * .00026,
      p1: Math.random() * 6.283, p2: Math.random() * 6.283, r: .8 + Math.random() * 1.2, glow: Math.random(),
      ox: 0, oy: 0, vx: 0, vy: 0, x: 0, y: 0, heat: 0 });
    var reach = Math.max(cw, ch) * 1.6;
    for (i = 0; i < nodes.length; i++) for (j = i + 1; j < nodes.length; j++)
      if (Math.hypot(nodes[i].bx - nodes[j].bx, nodes[i].by - nodes[j].by) < reach) links.push([nodes[i], nodes[j], reach * 1.35]);
  }

  function step(dt) {
    var k = Math.min(dt / 16.7, 2);
    clock += dt;
    ptr.power += (ptr.on - ptr.power) * .08 * k;
    nodes.forEach(function (n) {
      var x = n.bx + Math.sin(clock * n.f1 + n.p1) * n.amp, y = n.by + Math.cos(clock * n.f2 + n.p2) * n.amp;
      var dx = ptr.x - x, dy = ptr.y - y, d = Math.hypot(dx, dy) || 1, tx = 0, ty = 0;
      n.heat = 0;
      if (d < RADIUS && ptr.power > .002) {
        var f = 1 - d / RADIUS; n.heat = f * ptr.power;
        var m = -PUSH * f * f;
        tx = dx / d * m * ptr.power; ty = dy / d * m * ptr.power;
      }
      // A light spring, so the threads lag, stretch and settle
      n.vx = (n.vx + (tx - n.ox) * .035 * k) * Math.pow(.86, k); n.vy = (n.vy + (ty - n.oy) * .035 * k) * Math.pow(.86, k);
      n.ox += n.vx * k; n.oy += n.vy * k; n.x = x + n.ox; n.y = y + n.oy;
    });
  }

  function line(g, a, b, alpha, hot) {
    g.strokeStyle = 'rgba(' + (hot > .04 ? '110,200,255' : '125,196,228') + ',' + alpha.toFixed(3) + ')';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }

  function draw() {
    views.forEach(function (v) {
      var g = v.ctx, pad = 60;
      g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); g.clearRect(0, 0, v.w, v.h); g.translate(-v.x, -v.y); g.lineWidth = 1;
      function near(p) { return p.x > v.x - pad && p.x < v.x + v.w + pad && p.y > v.y - pad && p.y < v.y + v.h + pad; }
      links.forEach(function (l) {
        if (!near(l[0]) && !near(l[1])) return;
        var d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y), s = 1 - d / l[2], h = Math.max(l[0].heat, l[1].heat);
        if (s > 0) line(g, l[0], l[1], s * (.26 + h * .6), h);
      });
      nodes.forEach(function (n) {
        if (!near(n)) return;
        var tw = .5 + .5 * Math.sin(clock * .0011 + n.p1 * 3);
        g.fillStyle = 'rgba(' + (n.heat > .04 ? '150,215,255' : '165,205,230') + ',' + Math.min(1, .28 + n.glow * tw * .3 + n.heat * .6).toFixed(3) + ')';
        g.beginPath(); g.arc(n.x, n.y, n.r + n.heat * 1.5, 0, 6.283); g.fill();
      });
    });
  }

  function frame(now) { step(Math.min(now - (last || now), 50)); last = now; draw(); raf = requestAnimationFrame(frame); }
  function sync() {
    var run = visible && !document.hidden && !still.matches;
    if (run && raf === null) { last = 0; raf = requestAnimationFrame(frame); }
    if (!run && raf !== null) { cancelAnimationFrame(raf); raf = null; }
  }
  function reset() { build(); step(0); draw(); }

  reset();
  new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; sync(); }).observe(grid);
  document.addEventListener('visibilitychange', sync);
  still.addEventListener('change', function () { ptr.on = ptr.power = 0; sync(); });
  var timer, width = grid.clientWidth;
  window.addEventListener('resize', function () {
    // A phone's address bar resizes the window on scroll; only width matters
    if (grid.clientWidth === width) return;
    width = grid.clientWidth; clearTimeout(timer); timer = setTimeout(reset, 180);
  });
  grid.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var r = grid.getBoundingClientRect(), own = panels[0].offsetParent === grid;
    ptr.x = e.clientX - r.left - origin.x + (own ? 0 : grid.offsetLeft);
    ptr.y = e.clientY - r.top - origin.y + (own ? 0 : grid.offsetTop);
    ptr.on = 1;
  }, { passive: true });
  grid.addEventListener('pointerleave', function () { ptr.on = 0; });
})();
