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
     Beads (moments) flow from "now" into the past. Once per cycle a stored
     pattern lights up and the thread at "now" repeats its curve.
     Everything is a function of time t, so a still frame is just one t. */
  (function () {
    var cv = document.querySelector('.alpha-canvas');
    var ctx = cv && cv.getContext && cv.getContext('2d');
    if (!ctx) return;

    var SPEED = 0.26, CYCLE = 18, START = 5.5, DUR = 5;   // units/s, then seconds
    var STILL = CYCLE + START + DUR * 0.86;               // frame shown with reduced motion
    var YAW = 0.5, PITCH = 0.1, FOCAL = 5, BAND = 0.23, RING = 0.35;
    var W = 0, H = 0, S = 1, len = 4.2, cx = 0, cy = 0, yaw = YAW, px = 1;
    var col = {}, t = STILL, last = 0, raf = 0, seen = false;

    function rgb(name) {
      var h = getComputedStyle(root).getPropertyValue(name).trim().slice(1);
      return parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16);
    }
    function readColours() {
      col = { thread: rgb('--accent'), pattern: rgb('--accent-2'), now: rgb('--warm'), core: rgb('--orb-core'),
              ring: rgb('--faint'), text: rgb('--text'), bg: rgb('--bg'), font: getComputedStyle(document.body).fontFamily };
    }
    function c(name, a) { return 'rgba(' + col[name] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }
    function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

    // The stored curve: a dip, a rise, a dip. u runs 0..1.
    function curve(u) {
      if (u <= 0 || u >= 1) return [0, 0];
      var w = Math.sin(Math.PI * u);
      return [0.18 * w * Math.cos(2.7 * Math.PI * (u - 0.5)) * Math.min(1, 1.6 * w), 0.1 * w * w * Math.sin(2 * Math.PI * u)];
    }
    function phase(s) { return ((s % CYCLE) + CYCLE) % CYCLE; }
    // Thread position at moment s, plus how strongly the pattern colours it.
    function moment(s) {
      var u = (phase(s) - START) / DUR, k = curve(u);
      return { y: 0.045 * Math.sin(0.9 * s) + 0.025 * Math.sin(2.1 * s + 1) + k[0],
               z: 0.05 * Math.sin(0.7 * s + 2) + k[1],
               lit: u > 0 && u < 1 ? ease(Math.min(u, 1 - u) * 6) : 0 };
    }
    function project(x, y, z) {
      var X = x * Math.cos(yaw) + z * Math.sin(yaw), d = -x * Math.sin(yaw) + z * Math.cos(yaw);
      var f = FOCAL / (FOCAL + d);
      return { x: cx + X * f * S, y: cy - (y * Math.cos(PITCH) + d * Math.sin(PITCH)) * f * S, f: f };
    }
    function ring(x, r, front, style, width) {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath();
      for (var i = 0; i <= 28; i++) {
        var a = (front ? Math.PI : 0) + Math.PI * i / 28;
        var p = project(x, r * Math.cos(a), r * Math.sin(a));
        if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      }
      ctx.stroke();
    }
    function rings(front) {
      for (var x = -0.65; x > -len + 0.1; x -= 0.65) ring(x, RING, front, c('ring', 0.10 + 0.14 * (1 + x / len)), 1);
      ring(0, RING, front, c('ring', 0.34), 1);
      ring(0, BAND, front, c('now', front ? 0.95 : 0.6), front ? 2.4 : 1.6);
    }
    function glow(p, r, name, a) {
      var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, c(name, a)); g.addColorStop(0.35, c(name, a * 0.45)); g.addColorStop(1, c(name, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
    function dot(p, r, style) { ctx.fillStyle = style; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); }
    function label(txt, x, y, align, name, a) {
      ctx.font = '600 ' + (W < 480 ? 12 : 13) + 'px ' + col.font; ctx.textAlign = align;
      ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = c('bg', 0.3); ctx.strokeText(txt, x, y);
      ctx.fillStyle = c(name, a); ctx.fillText(txt, x, y);
    }

    function draw() {
      if (!W) return;
      ctx.setTransform(px, 0, 0, px, 0, 0); ctx.clearRect(0, 0, W, H);
      yaw = YAW + 0.07 * Math.sin(t * 2 * Math.PI / (CYCLE * 2) + 0.6);
      cx = W * (W < 480 ? 0.77 : 0.8); cy = H * 0.665;
      var far = project(-len, 0, 0); S *= (cx - W * 0.05) / (cx - far.x);   // keep the past end at the left edge
      var size = Math.max(0.72, Math.min(1.1, S / 230));
      var ph = phase(t), lit = ease((ph - START + 2.2) / 1.4) * (1 - ease((ph - START - DUR) / 2.5));
      var i, p, q, m;

      rings(false);

      // The stored pattern, floating above the past: a few strands, one per earlier use.
      var span = SPEED * DUR, x0 = -len * 0.6 - span / 2, top = 0.5, mid;
      for (var k = -2; k <= 2; k++) {
        ctx.beginPath();
        for (i = 0; i <= 44; i++) {
          m = curve(i / 44); p = project(x0 + span * i / 44, top + m[0] * (1 + k * 0.09), m[1] + k * 0.03);
          if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
          if (!k && i === 22) mid = p;
        }
        ctx.lineCap = 'round';
        if (!k && lit > 0) { ctx.strokeStyle = c('pattern', 0.2 * lit); ctx.lineWidth = 11 * size; ctx.stroke(); }
        ctx.strokeStyle = c('pattern', k ? 0.16 + 0.24 * lit : 0.5 + 0.5 * lit); ctx.lineWidth = (k ? 1 : 2.4 + lit) * size; ctx.stroke();
      }

      // Recall: a soft light drifts from the pattern to now.
      var a = project(x0 + span, top, 0), now = moment(t), b = project(0, now.y, now.z);
      var go = (ph - START + 1.5) / 1.9, ctl = { x: (a.x + b.x) / 2 + 0.1 * (b.x - a.x), y: Math.min(a.y, b.y) - 0.02 * H };
      if (lit > 0) {
        ctx.setLineDash([2, 7]); ctx.strokeStyle = c('pattern', 0.55 * lit); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(ctl.x, ctl.y, b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
      }
      if (go > 0 && go < 1) {
        var g = ease(go), n = 1 - g;
        glow({ x: n * n * a.x + 2 * n * g * ctl.x + g * g * b.x, y: n * n * a.y + 2 * n * g * ctl.y + g * g * b.y }, 13 * size, 'pattern', 0.9 * Math.sin(Math.PI * go));
      }

      // The thread, oldest first.
      var life = len / SPEED, step = 0.12;
      for (var s = Math.ceil((t - life) / step) * step, prev = null; s < t + step; s += step) {
        var at = Math.min(s, t); m = moment(at); q = project((at - t) * SPEED, m.y, m.z);
        var age = 1 - (t - at) / life;
        if (prev) {
          ctx.lineWidth = 1.8 * q.f * size; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = c('thread', (0.08 + 0.6 * age) * (1 - m.lit)); ctx.stroke();
          if (m.lit) { ctx.strokeStyle = c('pattern', (0.25 + 0.75 * age) * m.lit); ctx.lineWidth *= 1.5; ctx.stroke(); }
        }
        prev = q;
      }
      var gap = 0.4;
      for (s = Math.ceil((t - life) / gap) * gap; s < t; s += gap) {
        m = moment(s); q = project((s - t) * SPEED, m.y, m.z); age = 1 - (t - s) / life;
        var r = (2 + 1.9 * age) * q.f * size, fade = Math.min(1, age * 7);
        dot(q, r, c('bg', fade)); dot(q, r, c('thread', (0.3 + 0.7 * age) * fade * (1 - m.lit)));
        if (m.lit) dot(q, r * 1.1, c('pattern', (0.45 + 0.55 * age) * m.lit));
      }

      // Now.
      var breathe = 1 + 0.06 * Math.sin(t * 1.3);
      glow(b, 40 * size * breathe, 'now', 0.75); dot(b, 8 * size, c('now', 1)); dot(b, 5 * size, c('core', 1));
      rings(true);

      p = project(-len, 0, 0);
      label('past', p.x + 0.1 * S, p.y + RING * p.f * S + 18, 'center', 'ring', 1);
      label('now', project(0, 0, 0).x + BAND * S * 0.62 + 12, project(0, 0, 0).y + 4, 'left', 'text', 1);
      label('a stored pattern', mid.x, mid.y - 13, 'center', 'pattern', 1);
    }

    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (!w || (w === W && h === H && d === px)) return;
      W = w; H = h; px = d; len = W < 480 ? 2.5 : 4.2; S = W / 4;
      cv.width = Math.round(W * px); cv.height = Math.round(H * px);
      cx = W * (W < 480 ? 0.77 : 0.8); cy = H * 0.665; draw();
    }
    function frame(ms) {
      raf = requestAnimationFrame(frame);
      var dt = ms - last; if (dt < 30) return;            // about 30 frames a second is plenty
      last = ms; t += Math.min(dt, 100) / 1000; draw();
    }
    function sync() {
      var run = seen && !reduceMotion.matches;
      if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
      if (reduceMotion.matches) { t = STILL; draw(); }
    }
    function recolour() { readColours(); draw(); }

    readColours(); size();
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
