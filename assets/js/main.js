/* Naveen Kumar Palani — small progressive enhancements.
   The page works fully without this file. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  /* ---------- Light / dark toggle ---------- */
  var toggle = document.querySelector('.theme-toggle');
  function currentTheme() {
    return root.getAttribute('data-theme') || (systemDark.matches ? 'dark' : 'light');
  }
  function syncToggle() {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    toggle.setAttribute('aria-label', 'Switch to ' + next + ' mode');
    var meta = document.querySelectorAll('meta[name="theme-color"]');
    var color = currentTheme() === 'dark' ? '#0b0d14' : '#f4f5fb';
    for (var i = 0; i < meta.length; i++) meta[i].setAttribute('content', color);
  }
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      syncToggle();
    });
    systemDark.addEventListener && systemDark.addEventListener('change', syncToggle);
    syncToggle();
  }

  /* ---------- Background follows the cursor (mouse only) ----------
     The colour layers drift a little toward the pointer and a faint glow
     trails it. When the pointer rests, everything eases back. Skipped on
     touch screens and when reduced motion is requested. */
  (function () {
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    var layers = Array.prototype.slice.call(document.querySelectorAll('.bg__layer'));
    var glow = document.querySelector('.bg__glow');
    if (!layers.length || !glow) return;

    var REACH = 46;        // max drift in px for the deepest layer
    var EASE = 0.045;      // lower = slower, softer
    var IDLE_MS = 1400;    // pointer rest time before easing back
    var tx = 0, ty = 0, cx = 0, cy = 0;          // layer drift: target / current
    var gx = 0, gy = 0, gtx = 0, gty = 0;        // glow position
    var go = 0, gto = 0;                         // glow opacity
    var running = false, idleTimer = 0, placed = false;

    function enabled() { return finePointer.matches && !reduceMotion.matches; }

    function frame() {
      cx += (tx - cx) * EASE; cy += (ty - cy) * EASE;
      gx += (gtx - gx) * EASE * 1.6; gy += (gty - gy) * EASE * 1.6;
      go += (gto - go) * 0.05;
      for (var i = 0; i < layers.length; i++) {
        var depth = +layers[i].getAttribute('data-depth') || 1;
        layers[i].style.transform = 'translate3d(' + (cx * depth).toFixed(2) + 'px,' + (cy * depth).toFixed(2) + 'px,0)';
      }
      glow.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
      glow.style.opacity = go.toFixed(3);
      var settled = Math.abs(tx - cx) < 0.1 && Math.abs(ty - cy) < 0.1 &&
                    Math.abs(gtx - gx) < 0.3 && Math.abs(gty - gy) < 0.3 && Math.abs(gto - go) < 0.002;
      if (settled) { running = false; return; }
      requestAnimationFrame(frame);
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

    function rest() { tx = 0; ty = 0; gto = 0; kick(); }

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !enabled()) return;
      var w = window.innerWidth, h = window.innerHeight;
      tx = ((e.clientX / w) - 0.5) * 2 * REACH;
      ty = ((e.clientY / h) - 0.5) * 2 * REACH;
      gtx = e.clientX; gty = e.clientY; gto = 1;
      if (!placed) { gx = gtx; gy = gty; placed = true; }
      clearTimeout(idleTimer);
      idleTimer = setTimeout(rest, IDLE_MS);
      kick();
    }, { passive: true });
    document.addEventListener('pointerleave', rest);
    window.addEventListener('blur', rest);
    reduceMotion.addEventListener && reduceMotion.addEventListener('change', function () {
      if (reduceMotion.matches) { cx = cy = tx = ty = 0; go = gto = 0; kick(); }
    });
  })();

  /* ---------- Alphapraxis: the thread ----------
     A small version of the Lab view in alphapraxis-demo.html. The camera, rings,
     stored patterns, thread and self band use the demo's own formulas and numbers.
     Changed for a small picture: patterns take turns on a timer, and the band recovers faster. */
  (function () {
    var cv = document.querySelector('.alpha-canvas');
    var ctx = cv && cv.getContext && cv.getContext('2d');
    if (!ctx) return;

    var VX = 0.3, D = 4, PAST = 3.3, FUT = 1.5, FIT = 0.9, LX = -1.7, YAW = -0.5, PITCH = 0.28, TAU = Math.PI * 2;
    var SPEED = 0.5, EVERY = 13, FIRST = 9, STEP = 1 / 30;        // demo runs at half speed; times in demo seconds
    var ORDER = [0, 1, 5, 3];                                     // which stored pattern is recalled, in turn
    var STILL = FIRST + D * 0.8;                                  // frame shown with reduced motion
    var W = 0, H = 0, S = 1, SC = 0.55, cx = 0, cy = 0, px = 1, yaw = YAW;
    var t = 0, hist = [], count = 0, band = 0.4, last = 0, raf = 0, seen = false, C;

    var DARK = { pats: ['#a78bfa', '#9be15d', '#ff6b4a', '#5aa9ff', '#ff7ad9', '#3ddbd9'],
                 rings: ['80,220,120', '255,230,90', '255,150,50', '255,70,70'],
                 thread: '255,200,87', bead: '255,255,255', band: '255,210,90', axis: '154,165,200', ring: 0.2, rail: 0.12, sleeve: 1 };
    var LIGHT = { pats: ['#7453e6', '#4c9417', '#d9482a', '#2b78d8', '#cc3aa2', '#0d8a86'],
                  rings: ['24,140,62', '168,136,0', '214,110,8', '208,48,48'],
                  thread: '196,120,0', bead: '110,62,0', band: '206,136,0', axis: '96,104,132', ring: 0.27, rail: 0.17, sleeve: 1.25 };
    var RADII = [0.22, 0.45, 0.7, 1];

    function sin(x) { return Math.sin(Math.PI * x); }
    function bump(u, c, w) { return Math.exp(-(((u - c) / w) * ((u - c) / w))); }
    // The demo's six stored patterns: Fear, Joy, Anger, Sadness, Surprise, Comfort.
    var PATS = [
      { act: 0.8, emo: 0.9, f: function (u) { return [-0.55 * sin(u), 0.85 * bump(u, 0.22, 0.12) + 0.35 * sin(u) * (1 - u)]; } },
      { act: 0.6, emo: 0.7, f: function (u) { return [0.65 * sin(u), 0.3 * sin(2 * u)]; } },
      { act: 0.8, emo: 0.8, f: function (u) { return [-0.45 * sin(u), 0.6 * sin(u) + 0.14 * sin(12 * u) * sin(u)]; } },
      { act: 0.3, emo: 0.8, f: function (u) { return [-0.6 * Math.sqrt(Math.max(0, sin(u))), -0.45 * sin(u)]; } },
      { act: 0.7, emo: 0.5, f: function (u) { return [0.25 * sin(u), 0.95 * bump(u, 0.12, 0.06) + 0.15 * sin(u)]; } },
      { act: 0.4, emo: 0.6, f: function (u) { return [0.32 * sin(2 * u) + 0.2 * sin(u), 0.15 * (1 - Math.cos(TAU * u)) - 0.15 * sin(u)]; } }
    ];
    // A pattern's curve at u (0..1), as the demo draws it: [state A, state B].
    function shape(i, u) {
      var P = PATS[i], v = P.f(u), e = sin(u), a = 0.35 + 0.9 * P.act;
      return [v[0] * a + e * (0.11 * Math.sin(TAU * 5 * u + i) + 0.04 * Math.sin(TAU * 13 * u + i)),
              (v[1] * a + e * (0.11 * Math.cos(TAU * 6 * u + i) + 0.04 * Math.cos(TAU * 11 * u))) * Math.min(1, P.emo * 2)];
    }
    var CURVES = PATS.map(function (P, i) {
      var pts = [], far = 0, best = -1;
      for (var k = 0; k <= 110; k++) {
        pts.push(shape(i, k / 110));
        if (Math.abs(pts[k][0]) > best) { best = Math.abs(pts[k][0]); far = k; }   // furthest point, where the label goes
      }
      return { pts: pts, top: far };
    });

    function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
    function turn(s) {                                            // which recall is on or next, and how far in
      var n = Math.max(0, Math.floor((s - FIRST + 3) / EVERY));
      return { pid: ORDER[n % ORDER.length], u: (s - FIRST - n * EVERY) / D };
    }
    function present(s) {
      var y = 0.16 * Math.sin(0.7 * s) + 0.08 * Math.sin(1.9 * s + 1), z = 0.13 * Math.sin(0.5 * s + 2) + 0.07 * Math.sin(2.3 * s);
      var r = turn(s), pid = -1, v;
      if (r.u >= 0 && r.u <= 1) { v = shape(r.pid, r.u); y += v[0]; z += v[1]; pid = r.pid; }
      return { t: s, y: y, z: z, pid: pid };
    }
    function step() {
      t += STEP;
      var p = present(t), r = Math.sqrt(p.y * p.y + p.z * p.z);
      band = r > band ? Math.max(0.132, band - STEP * (0.15 + 2 * (r - band)))
                      : Math.min(0.62, band + STEP * (0.01 + 0.13 * (1 - band) * (1 - band)));
      p.band = band; p.n = count++; hist.push(p);
      while ((hist[0].t - t) * VX < -PAST) hist.shift();
    }
    function runTo(s) { t = 0; hist = []; count = 0; band = 0.4; while (t < s) step(); }

    function P(x, y, z) {
      var X = (x + 0.85) * SC, Y = y * 0.75, Z = z * 0.75, a = Math.cos(yaw), b = Math.sin(yaw);
      var x1 = X * a - Z * b, z1 = X * b + Z * a, y1 = Y * Math.cos(PITCH) - z1 * Math.sin(PITCH);
      var f = 2.6 / (2.6 + Y * Math.sin(PITCH) + z1 * Math.cos(PITCH));
      return { x: cx + x1 * S * f, y: cy - y1 * S * f, f: f };
    }
    function rgba(c, a) { return 'rgba(' + c + ',' + a + ')'; }
    function path(pts, style, width, alpha) {
      ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath();
      for (var i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i].x, pts[i].y); else ctx.moveTo(pts[i].x, pts[i].y); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    function ring(x, r, style, width, alpha) {
      var pts = []; for (var i = 0; i <= 32; i++) pts.push(P(x, r * Math.cos(i / 32 * TAU), r * Math.sin(i / 32 * TAU)));
      path(pts, style, width, alpha);
    }
    function dot(p, r) { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); }
    function label(txt, x, y, style, align) {
      ctx.font = '600 ' + (W < 480 ? 12 : 13) + 'px ' + C.font; ctx.textAlign = align || 'left'; ctx.lineJoin = 'round';
      ctx.lineWidth = 4; ctx.strokeStyle = C.halo; ctx.strokeText(txt, x, y); ctx.fillStyle = style; ctx.fillText(txt, x, y);
    }

    function draw() {
      if (!W || !hist.length) return;
      ctx.setTransform(px, 0, 0, px, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineCap = ctx.lineJoin = 'round';
      yaw = YAW + 0.05 * Math.sin(t * 0.12);
      var i, k, x, h, p, q, r = turn(t), every = W < 480 ? 6 : 3, lit = ease((r.u * D + 2.2) / 1.6) * (1 - ease((r.u * D - D) / 2)), n = hist.length;

      // Axes, then the four rings repeated along time.
      path([P(-PAST, 0, 0), P(FUT, 0, 0)], rgba(C.axis, 0.28), 1);
      path([P(0, -1, 0), P(0, 1, 0)], rgba(C.axis, 0.22), 1); path([P(0, 0, -1), P(0, 0, 1)], rgba(C.axis, 0.22), 1);
      for (i = 0; i < 4; i++) {
        var R = RADII[i];
        for (x = -3; x <= FUT; x += 0.75) ring(x, R, rgba(C.rings[i], C.ring), 1);
        [[R, 0], [-R, 0], [0, R], [0, -R]].forEach(function (e) { path([P(-PAST, e[0], e[1]), P(FUT, e[0], e[1])], rgba(C.rings[i], C.rail), 1); });
      }

      // Stored patterns, resting in the past. The recalled one lights up.
      var zf = P(LX + 0.6, 0, 0).f, name;
      for (i = 0; i < 6; i++) {
        var on = i === r.pid ? lit : 0, pts = CURVES[i].pts.map(function (v, k) { return P(LX + k / 110 * D * VX, v[0], v[1]); });
        if (on) path(pts, C.pats[i], 7 * zf, 0.22 * on);
        path(pts, C.pats[i], (1.4 + 1.3 * on) * zf, 0.4 + 0.58 * on);
        if (i === r.pid) name = pts[CURVES[i].top];
      }

      // The self band's trail: one ring per bead, joined by eight thin lines.
      for (i = 0; i < n; i++) if ((h = hist[i]).n % every === 0) ring((h.t - t) * VX, h.band, rgba(C.band, C.sleeve * (0.04 + 0.12 * i / n)), 1);
      for (k = 0; k < 8; k++) {
        var ca = Math.cos(k / 8 * TAU), sa = Math.sin(k / 8 * TAU), rail = [];
        for (i = 0; i < n; i += 3) { h = hist[i]; rail.push(P((h.t - t) * VX, h.band * ca, h.band * sa)); }
        rail.push(P(0, band * ca, band * sa)); path(rail, rgba(C.band, 0.28 * C.sleeve), 0.8);
      }
      ring(0, band, rgba(C.band, 0.95), 2.5);

      // While a pattern is applied it spreads outward from now.
      if (r.u > 0 && r.u < 1.15) {
        var spread = PATS[r.pid].emo * Math.min(1, r.u * D / 1.5), out = 1 - ease((r.u - 0.9) / 0.25);
        ring(0, spread, C.pats[r.pid], 2.5, 0.5 * out); ring(0, spread * 0.8, C.pats[r.pid], 5, 0.16 * out);
      }

      // The lived thread, sliding back from now.
      for (i = 1, p = P((hist[0].t - t) * VX, hist[0].y, hist[0].z); i < n; i++, p = q) {
        h = hist[i]; q = P((h.t - t) * VX, h.y, h.z);
        var al = 0.25 + 0.65 * i / n, mix = h.pid >= 0;
        path([p, q], mix ? C.pats[(h.pid + Math.floor(h.t * 2.5)) % 6] : rgba(C.thread, al), (mix ? 2.2 : 1.7) * q.f, mix ? 0.8 : 1);
        if (h.n % every === 0) { ctx.fillStyle = rgba(C.bead, al); dot(q, (every > 3 ? 2.2 : 1.9) * q.f); }
      }

      // Now.
      h = hist[n - 1]; p = P(0, h.y, h.z);
      var rad = 22 * p.f * (1 + 0.08 * Math.sin(t * 2.4)), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
      g.addColorStop(0, C.core); g.addColorStop(0.3, rgba(C.glow, 0.9)); g.addColorStop(1, rgba(C.glow, 0));
      ctx.fillStyle = g; dot(p, rad);

      q = P(-PAST, 0, 0); label('past', Math.max(q.x - 4, W * 0.08), q.y + 18, C.muted);
      label('now', p.x + 15, p.y - 12, C.text);
      if (name && lit > 0.02) { ctx.globalAlpha = lit; label('a stored pattern', name.x, name.y + (name.y > P(0, 0, 0).y ? 22 : -12), C.pats[r.pid], 'center'); ctx.globalAlpha = 1; }
    }

    function readColours() {
      var s = getComputedStyle(root), v = function (k) { return s.getPropertyValue(k).trim(); };
      var dark = parseInt(v('--bg').slice(1, 3), 16) < 128;
      C = dark ? DARK : LIGHT;
      C.text = v('--text'); C.muted = v('--muted'); C.font = getComputedStyle(document.body).fontFamily;
      C.halo = dark ? 'rgba(11,13,20,.6)' : 'rgba(255,255,255,.75)'; C.core = dark ? '#fff' : '#fff8e6'; C.glow = dark ? '255,200,87' : '236,150,10';
    }
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1), lo = 0.4, hi = 1.05, a, b;
      if (!w || (w === W && h === H && d === px)) return;
      W = w; H = h; px = d; cv.width = Math.round(W * px); cv.height = Math.round(H * px);
      // Stretch the time axis until the past and a little of the future fill the width, then centre it.
      S = H * 0.45; yaw = YAW; cx = 0; cy = H * 0.56;
      for (var i = 0; i < 12; i++) { SC = (lo + hi) / 2; if (P(FIT, 0, 0).x - P(-PAST, 0, 0).x > W * 0.86) hi = SC; else lo = SC; }
      a = P(-PAST, 0, 0).x; b = P(FIT, 0, 0).x; cx = W / 2 - (a + b) / 2; draw();
    }
    function frame(ms) {
      raf = requestAnimationFrame(frame);
      var dt = ms - last; if (dt < 30) return;                    // about 30 frames a second is plenty
      last = ms; owed += Math.min(dt, 100) / 1000 * SPEED;
      while (owed >= STEP) { step(); owed -= STEP; }
      draw();
    }
    var owed = 0;
    function sync() {
      var run = seen && !reduceMotion.matches;
      if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
      if (reduceMotion.matches) { runTo(STILL); draw(); }
    }
    function recolour() { readColours(); draw(); }

    readColours(); runTo(reduceMotion.matches ? STILL : FIRST - 3); size();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else window.addEventListener('resize', size);
    new MutationObserver(recolour).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    systemDark.addEventListener && systemDark.addEventListener('change', recolour);
    reduceMotion.addEventListener && reduceMotion.addEventListener('change', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; sync(); }).observe(cv);
    }
  })();

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reduceMotion.matches) {
    for (var r = 0; r < reveals.length; r++) reveals[r].classList.add('is-visible');
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    for (var k = 0; k < reveals.length; k++) io.observe(reveals[k]);
  }

  /* ---------- Research tree lines ---------- */
  var tree = document.querySelector('[data-tree]');
  if (!tree) return;
  var svg = tree.querySelector('.tree__lines');
  var rootNode = tree.querySelector('.node--root');
  var kids = Array.prototype.slice.call(tree.querySelectorAll('.node--child'));
  var NS = 'http://www.w3.org/2000/svg';

  svg.innerHTML =
    '<defs><linearGradient id="tree-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" style="stop-color:var(--line)"/><stop offset="1" style="stop-color:var(--line-2)"/>' +
    '</linearGradient></defs><g class="branches"></g><g class="pulses"></g>';
  var gBranches = svg.querySelector('.branches');
  var gPulses = svg.querySelector('.pulses');
  var branches = [], pulses = [];
  kids.forEach(function () {
    var b = document.createElementNS(NS, 'path');
    b.setAttribute('class', 'branch'); b.setAttribute('pathLength', '1');
    gBranches.appendChild(b); branches.push(b);
    var p = document.createElementNS(NS, 'path');
    p.setAttribute('class', 'pulse'); p.setAttribute('pathLength', '1');
    gPulses.appendChild(p); pulses.push(p);
  });

  function layout() {
    var t = tree.getBoundingClientRect();
    var r = rootNode.getBoundingClientRect();
    svg.setAttribute('viewBox', '0 0 ' + t.width + ' ' + t.height);
    var grad = svg.querySelector('#tree-grad');
    grad.setAttribute('y1', r.bottom - t.top);
    grad.setAttribute('y2', t.height);
    var boxes = kids.map(function (k) { return k.getBoundingClientRect(); });
    var stacked = boxes.length > 1 && Math.abs(boxes[0].top - boxes[1].top) > 4;
    var ry = r.bottom - t.top;

    boxes.forEach(function (b, i) {
      var d;
      if (!stacked) {
        // Curved branch from the root's bottom-centre to each child's top-centre.
        var x0 = r.left + r.width / 2 - t.left;
        var x1 = b.left + b.width / 2 - t.left;
        var y1 = b.top - t.top;
        var my = ry + (y1 - ry) * 0.55;
        d = 'M' + x0 + ',' + ry + ' C' + x0 + ',' + my + ' ' + x1 + ',' + my + ' ' + x1 + ',' + y1;
      } else {
        // Phones: a trunk down the left edge, rounding into each child.
        var tx = 14;
        var cy = b.top - t.top + 30;
        var kx = b.left - t.left;
        var rad = 14;
        d = 'M' + tx + ',' + ry + ' V' + (cy - rad) + ' Q' + tx + ',' + cy + ' ' + (tx + rad) + ',' + cy + ' H' + kx;
      }
      branches[i].setAttribute('d', d);
      pulses[i].setAttribute('d', d);
    });
  }

  layout();
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(tree);
  else window.addEventListener('resize', layout);

  // Draw the lines once the tree scrolls into view.
  if (!('IntersectionObserver' in window) || reduceMotion.matches) {
    tree.classList.add('is-drawn');
  } else {
    var tio = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        setTimeout(function () { tree.classList.add('is-drawn'); }, 250);
        tio.disconnect();
      }
    }, { threshold: 0.25 });
    tio.observe(tree);
  }

  // Hover: light up the branch(es) connected to the node.
  function hot(list, on) { list.forEach(function (b) { b.classList.toggle('is-hot', on); }); }
  rootNode.addEventListener('mouseenter', function () { hot(branches, true); });
  rootNode.addEventListener('mouseleave', function () { hot(branches, false); });
  kids.forEach(function (k, i) {
    k.addEventListener('mouseenter', function () { hot([branches[i]], true); });
    k.addEventListener('mouseleave', function () { hot([branches[i]], false); });
  });
})();
