// Animated figures and contents highlighting for the geometry series.
// Every scene is a pure function of time, so it can be scrubbed as well as played.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pen(svg) {
    const draw = (tag, attrs, text) => {
      const node = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      if (text !== undefined) node.textContent = text;
      svg.appendChild(node);
      return node;
    };
    return {
      draw,
      line: (x1, y1, x2, y2, c = 'axis', o = 1) => draw('line', {x1, y1, x2, y2, class: c, style: `opacity:${o}`}),
      dot: (cx, cy, r = 5, c = '') => draw('circle', {cx, cy, r, class: c}),
      text: (x, y, t, a = 'middle', c = '') => draw('text', {x, y, 'text-anchor': a, class: c}, t),
      path: (pts, c) => draw('path', {d: 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'), class: c}),
      truck(x, y, s = 1) {
        const g = draw('g', {class: 'truck', transform: `translate(${x} ${y}) scale(${s})`});
        for (const [rx, w, h] of [[-62, 44, 15], [-15, 15, 14]]) {
          const r = document.createElementNS(NS, 'rect');
          for (const [k, v] of Object.entries({x: rx, y: -h / 2, width: w, height: h, rx: 2.5})) r.setAttribute(k, v);
          g.appendChild(r);
        }
      }
    };
  }

  const scenes = {
    // Bearing-only triangulation of three landmarks from a camera moving forward.
    parallax() {
      const S = 5.4, X = x => 34 + S * x, Y = y => 122 - S * y;
      const marks = [
        {x: 70, y: 13, name: 'Roadside sign', c: ''},
        {x: 52, y: -12, name: 'Barrier post', c: ''},
        {x: 88, y: 0, name: 'Sign straight ahead', c: 'alt'}
      ];
      const END = 46, noise = 0.03, prior = 1 / 400;
      const history = marks.map(m => {
        let a = prior, b = 0, d = prior;
        const out = [];
        for (let p = 0; p <= END; p++) {
          const dx = m.x - p, dy = m.y, r2 = dx * dx + dy * dy, w = 1 / (noise * noise * r2 * r2);
          if (dx > 3) { a += w * dy * dy; b -= w * dx * dy; d += w * dx * dx; }
          const det = a * d - b * b;
          out.push([d / det, -b / det, a / det]);
        }
        return out;
      });
      return {seconds: 9, render(t, g) {
        const p = END * t, k = Math.floor(p);
        g.line(20, Y(0), 620, Y(0), 'axis dashed', .45);
        marks.forEach((m, i) => {
          const [xx, xy, yy] = history[i][k];
          const mean = (xx + yy) / 2, gap = Math.hypot((xx - yy) / 2, xy);
          const angle = -Math.atan2(2 * xy, xx - yy) * 90 / Math.PI;
          for (let q = 0; q <= k; q += 9) g.line(X(q), Y(0), X(m.x), Y(m.y), m.c, .22);
          g.line(X(p), Y(0), X(m.x), Y(m.y), m.c, .9);
          g.draw('ellipse', {cx: X(m.x), cy: Y(m.y), rx: S * Math.sqrt(mean + gap), ry: Math.max(4, S * Math.sqrt(Math.max(mean - gap, 0))),
            class: 'cloud ' + m.c, transform: `rotate(${angle} ${X(m.x)} ${Y(m.y)})`});
          g.dot(X(m.x), Y(m.y), 4, m.c);
          g.text(X(m.x), Y(m.y) + (m.y > 0 ? -22 : m.y < 0 ? 34 : -34), m.name);
        });
        g.truck(X(p), Y(0));
        const sd = i => Math.sqrt(history[i][k][0]).toFixed(1);
        return `After ${p.toFixed(0)} m of driving, distance along the road is known to ±${sd(0)} m for the roadside sign and ±${sd(2)} m for the sign straight ahead.`;
      }};
    },

    // The same estimate scored three ways: from the start, rigidly aligned, and rescaled.
    align() {
      const n = 60, truth = [], est = [];
      let x = 0, y = 0, h = .1, u = 0, w = 0, e = .1 + .16;
      for (let i = 0; i < n; i++) {
        truth.push([x, y]); est.push([u, w]);
        const turn = i > 14 && i < 28 ? .085 : i > 36 && i < 50 ? -.1 : 0;
        h += turn; e += turn + .0012;
        x += 7 * Math.cos(h); y += 7 * Math.sin(h);
        u += 5.2 * Math.cos(e); w += 5.2 * Math.sin(e);
      }
      const mean = a => [0, 1].map(k => a.reduce((q, p) => q + p[k], 0) / n);
      const mt = mean(truth), me = mean(est);
      let c = 0, s = 0, v = 0;
      truth.forEach((p, i) => { const a = est[i][0] - me[0], b = est[i][1] - me[1], X = p[0] - mt[0], Y = p[1] - mt[1];
        c += a * X + b * Y; s += a * Y - b * X; v += a * a + b * b; });
      const angle = Math.atan2(s, c), scale = Math.hypot(c, s) / v;
      const fit = (r, k, m) => {                              // r rotation, k scale, m share of the centering
        const cos = Math.cos(r) * k, sin = Math.sin(r) * k;
        return est.map(([a, b]) => { const A = a - m * me[0], B = b - m * me[1];
          return [cos * A - sin * B + m * mt[0], sin * A + cos * B + m * mt[1]]; });
      };
      const rms = a => Math.sqrt(a.reduce((q, p, i) => q + (p[0] - truth[i][0]) ** 2 + (p[1] - truth[i][1]) ** 2, 0) / n);
      const ends = truth.concat(est, fit(angle, 1, 1)), lo = [0, 1].map(k => Math.min(...ends.map(p => p[k]))), hi = [0, 1].map(k => Math.max(...ends.map(p => p[k])));
      const z = Math.min(560 / (hi[0] - lo[0]), 176 / (hi[1] - lo[1])), P = p => [40 + z * (p[0] - lo[0]), 200 - z * (p[1] - lo[1])];
      return {seconds: 12, render(t, g) {
        const ease = q => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
        const a = ease((t - .22) / .16), b = ease((t - .6) / .16);
        const now = fit(a * angle, 1 + b * (scale - 1), a);
        for (let i = 0; i < n; i += 4) { const p = P(now[i]), q = P(truth[i]); g.line(...p, ...q, 'alt', .45); }
        g.path(truth.map(P), 'trace'); g.path(now.map(P), 'trace alt');
        g.dot(42, 226, 5); g.text(54, 231, 'true path', 'start'); g.dot(152, 226, 5, 'alt'); g.text(164, 231, 'estimated path', 'start');
        const name = b > .5 ? 'Aligned with rescaling' : a > .5 ? 'Aligned by rotation and shift' : 'Both start at the same point';
        return `${name}. The error is ${rms(now).toFixed(0)} m.` + (b > .99 ? ` The path had to be stretched by ${(100 * (scale - 1)).toFixed(0)}% to get there.` : '');
      }};
    },

    // Image motion of static points. Turning ignores depth, driving divides by it.
    flow() {
      const F = 330, cx = 320, cy = 112, pts = [];
      [[-2.6, 1.5, 8], [2.8, 1.4, 8], [-3.4, -.6, 9], [3.6, -.9, 10], [-1.6, 1.5, 11], [4.4, 1.5, 12], [-5, 1.5, 13],
        [-34, -9, 80], [-16, -14, 85], [-4, -7, 90], [15, -15, 85], [30, -8, 80], [48, -13, 95], [-52, -12, 95]].forEach(p => pts.push(p));
      const see = ([x, y, z], yaw, go) => {
        const Z = z - go, a = Math.cos(yaw), b = Math.sin(yaw);
        const q = a * x - b * Z, w = b * x + a * Z;
        return [cx + F * q / w, cy + F * y / w];
      };
      return {seconds: 12, render(t, g) {
        const k = Math.min(2, Math.floor(t * 3)), s = Math.min(1, (t * 3 - k) * 1.35);
        const yaw = k === 1 ? 0 : s * .1, go = k === 0 ? 0 : s * 2.5;
        g.draw('rect', {x: 20, y: 8, width: 600, height: 208, rx: 8, class: 'frame'});
        g.line(20, cy, 620, cy, 'axis dashed', .4);
        pts.forEach(p => {
          const far = p[2] > 50, c = far ? 'alt' : '', [x0, y0] = see(p, 0, 0), [x1, y1] = see(p, yaw, go);
          g.line(x0, y0, x1, y1, c); g.dot(x0, y0, 2, c); g.dot(x1, y1, far ? 4 : 6, c);
        });
        g.dot(42, 234, 6); g.text(54, 239, 'near points, 8 to 13 m', 'start');
        g.dot(262, 234, 4, 'alt'); g.text(274, 239, 'far points, 80 to 95 m', 'start');
        return ['Turning only. Near and far points shift by almost the same amount.',
          'Driving forward only. Near points stream outward. Far points barely move.',
          'Both together. Far points show the turn, and near points show the travel.'][k];
      }};
    },

    // Kalman covariance for scale and accelerometer bias during a drive.
    scale() {
      const T = 40, dt = .1, acc = t => t < 9 ? 1.6 * Math.sin(Math.PI * t / 9) : t > 27 && t < 33 ? -1.9 * Math.sin(Math.PI * (t - 27) / 6) : 0;
      let P = [.25, 0, .04], v = 20, x = 0;                // var(scale), cov, var(bias)
      const log = [];
      for (let i = 0; i <= T / dt; i++) {
        const a = acc(i * dt), h = a / 2, R = .09;         // true scale is 2 m per visual unit
        P[2] += 1e-5;
        const u = h * P[0] + P[1], w = h * P[1] + P[2], s = h * u + w + R;
        P = [P[0] - u * u / s, P[1] - u * w / s, P[2] - w * w / s];
        x += v * dt; v += a * dt;
        log.push({t: i * dt, a, v, x, sd: 100 * Math.sqrt(P[0]) / 2});
      }
      const X = t => 92 + 520 * t / T, V = q => 182 - 4.5 * (q - 14), U = q => 300 - 3 * q;
      return {seconds: 12, render(t, g) {
        const n = Math.round(t * (log.length - 1)), now = log[n];
        g.line(20, 26, 620, 26); g.line(20, 74, 620, 74);
        for (let i = -1; i < 12; i++) { const q = 60 * i - (now.x * 5) % 60 + 40; if (q > 20 && q < 592) g.line(q, 50, q + 26, 50); }
        g.truck(330, 62, 1);
        g.text(20, 122, 'Speed', 'start'); g.text(20, 232, 'Scale', 'start'); g.text(20, 252, 'error', 'start');
        g.line(92, 182, 612, 182); g.line(92, 300, 612, 300);
        [[0, 9], [27, 33]].forEach(([a, b]) => g.draw('rect', {x: X(a), y: 92, width: X(b) - X(a), height: 208, class: 'band'}));
        g.path(log.slice(0, n + 1).map(q => [X(q.t), V(q.v)]), 'trace');
        g.path(log.slice(0, n + 1).map(q => [X(q.t), U(q.sd)]), 'trace alt');
        g.dot(X(now.t), V(now.v), 5); g.dot(X(now.t), U(now.sd), 5, 'alt');
        g.text(X(4.5), 320, 'speeding up'); g.text(X(18), 320, 'cruising'); g.text(X(30), 320, 'braking');
        return `${(now.v * 3.6).toFixed(0)} km/h. Scale is known to ±${now.sd.toFixed(1)}%.`;
      }};
    },

    // Schematic of alternating attention. Weights are invented for illustration.
    attention() {
      const cols = 5, rows = 4, step = 27, views = [[56, 56], [262, 56], [468, 56]];
      const truth = [[1, 1], [2, 1], [3, 2]], names = ['View A', 'View B', 'View C'];
      const at = (v, c, r) => [views[v][0] + c * step, views[v][1] + r * step];
      return {seconds: 14, render(t, g) {
        const phase = Math.min(11, Math.floor(t * 12)), layer = phase >> 1, global = phase % 2 === 1;
        const sharp = .12 * Math.pow(2.4, layer);
        const cells = [];
        views.forEach((_, v) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (global || v === 0) {
          const d = (c - truth[v][0]) ** 2 + (r - truth[v][1]) ** 2;
          if (!(v === 0 && d === 0)) cells.push({v, c, r, w: Math.exp(-sharp * d), hit: d === 0});
        } });
        const sum = cells.reduce((a, q) => a + q.w, 0), [qx, qy] = at(0, ...truth[0]);
        views.forEach(([x, y], v) => {
          g.draw('rect', {x: x - 18, y: y - 18, width: 144, height: 117, rx: 8, class: 'frame' + (global || v === 0 ? ' on' : '')});
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const [a, b] = at(v, c, r); g.draw('rect', {x: a - 9, y: b - 9, width: 18, height: 18, rx: 3, class: 'token'}); }
          g.text(x + 54, 182, names[v]);
        });
        cells.forEach(q => { const [a, b] = at(q.v, q.c, q.r), w = q.w / sum;
          g.draw('rect', {x: a - 9, y: b - 9, width: 18, height: 18, rx: 3, class: 'heat', style: `opacity:${Math.min(1, .06 + 2.6 * w)}`});
          if (w > .012) g.line(qx, qy, a, b, '', Math.min(.9, 2.4 * w)); });
        views.forEach((_, v) => { const [a, b] = at(v, ...truth[v]); if (v) g.draw('rect', {x: a - 12, y: b - 12, width: 24, height: 24, rx: 5, class: 'target'}); });
        g.dot(qx, qy, 7, 'alt');
        const hit = cells.filter(q => q.hit).reduce((a, q) => a + q.w, 0) / sum;
        return global ? `Global attention, step ${layer + 1} of 6. The two true matches hold ${(100 * hit).toFixed(0)}% of the weight.`
          : `Frame attention, step ${layer + 1} of 6. The token looks only at its own view.`;
      }};
    }
  };

  document.querySelectorAll('[data-motion]').forEach(fig => {
    const svg = fig.querySelector('svg'), button = fig.querySelector('button');
    const bar = fig.querySelector('input'), out = fig.querySelector('.readout');
    const scene = scenes[fig.dataset.motion](), g = pen(svg);
    let t = 0, last = 0, playing = false, wanted = !calm, frame = 0;

    function show() {
      svg.replaceChildren();
      out.textContent = scene.render(t, g);
      bar.value = Math.round(t * 1000);
      bar.setAttribute('aria-valuetext', out.textContent);
    }
    function tick(now) {
      if (!playing) return;
      t += Math.min(100, now - last) / 1000 / scene.seconds;
      last = now;
      if (t > 1.15) t = 0;                                  // hold the final state briefly
      const held = t; t = Math.min(t, 1); show(); t = held;
      frame = requestAnimationFrame(tick);
    }
    function set(on) {
      if (on === playing) return;
      playing = on;
      button.textContent = on ? 'Pause' : 'Play';
      cancelAnimationFrame(frame);
      if (on) { last = performance.now(); frame = requestAnimationFrame(tick); } else t = Math.min(t, 1);
    }
    button.removeAttribute('aria-pressed');
    button.addEventListener('click', () => { wanted = !playing; if (wanted && t >= 1) t = 0; set(wanted); });
    bar.addEventListener('input', () => { wanted = false; set(false); t = bar.value / 1000; show(); });
    fig.hidden = false;
    if (calm) t = 1;
    show();
    new IntersectionObserver(([e]) => set(e.isIntersecting && wanted), {threshold: .45}).observe(fig);
  });

  // Mark the current section in the side contents.
  const links = [...document.querySelectorAll('.toc-rail a')];
  if (links.length) {
    const heads = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
    let queued = false;
    const mark = () => {
      queued = false;
      let i = heads.findLastIndex(h => h && h.getBoundingClientRect().top < innerHeight * .3);
      links.forEach((a, j) => j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, {passive: true});
    mark();
  }
})();
