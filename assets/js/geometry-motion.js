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
      car(x, y, angle = 0, scale = 8, c = '') {                 // top view, scale in pixels per meter
        const g = draw('g', {class: 'car ' + c, transform: `translate(${x} ${y}) rotate(${angle}) scale(${scale})`});
        for (const [cls, rx, ry, w, h, r] of [['', -2.4, -1, 4.8, 2, .55], ['glass', .1, -.78, .95, 1.56, .25], ['glass', -1.95, -.7, .6, 1.4, .2]]) {
          const n = document.createElementNS(NS, 'rect');
          for (const [k, v] of Object.entries({class: cls, x: rx, y: ry, width: w, height: h, rx: r})) n.setAttribute(k, v);
          g.appendChild(n);
        }
      },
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

    // Ten seconds of localization on a light map: a Kalman filter along the road and one across it.
    // Grid-cell code: three repeating rulers, each ambiguous alone, name one place together.
    rulers() {
      const P = [7, 8, 9], span = 504, X = x => 20 + 600 * x / span;
      const fits = (x, step) => { const out = []; for (let v = ((x % step) + step) % step; v < span; v += step) out.push(v); return out; };
      return {seconds: 14, fits, render(u, g) {
        const n = u < .2 ? 1 : u < .4 ? 2 : 3, x = 187 + (u < .55 ? 0 : 150 * (u - .55) / .45), step = P.slice(0, n).reduce((a, b) => a * b, 1), all = fits(x, step);
        g.draw('rect', {x: 10, y: 14, width: 620, height: 30, class: 'road'}); g.truck(X(x), 29, .72);
        P.forEach((p, k) => { const y = 78 + 46 * k, on = k < n;
          g.text(10, y - 10, `Ruler ${k + 1} repeats every ${p} m`, 'start', 'tiny');
          if (on) for (const v of fits(x, p)) g.draw('line', {x1: X(v), x2: X(v), y1: y, y2: y + 18, class: '', style: 'stroke-width:2;opacity:.45'});
          else g.draw('line', {x1: 20, x2: 620, y1: y + 9, y2: y + 9, class: 'axis', style: 'opacity:.2'}); });
        g.text(10, 220, 'Where they all agree', 'start', 'tiny');
        for (const v of all) g.draw('line', {x1: X(v), x2: X(v), y1: 230, y2: 260, class: 'alt', style: `stroke-width:${n === 3 ? 5 : 2.5}`});
        g.draw('line', {x1: 20, x2: 620, y1: 262, y2: 262, class: 'axis', style: 'opacity:.4'});
        return n < 3 ? `${n === 1 ? 'One ruler' : 'Two rulers'}: ${all.length} possible places.` : u < .55 ? 'Three rulers: one place left out of 504.' : `The truck moves, every ruler slides, and the answer follows: ${Math.round(x)} m.`;
      }};
    },
    // Two trucks reach a hidden bend: one knows it from the map, one must see it first.
    foresight() {
      const V = 25, W = Math.sqrt(.98 / .01), bend = 2200, soft = .98, sight = 120, late = sight - V;
      const run = (a, from) => { const out = []; let x = 1780, v = V;
        for (let t = 0; t <= 34; t += .05) { out.push([x, v, x >= from && v > W]); if (x >= from && v > W) v = Math.max(W, v - a * .05); x += v * .05; } return out; };
      const a2 = (V * V - W * W) / (2 * late), from = bend - (V * V - W * W) / (2 * soft), A = run(soft, from), B = run(a2, bend - late);
      return {seconds: 11, a2, from, A, B, render(u, g) {
        const i = Math.round(u * 460), X = x => 66 + 1.17 * (x - 1780), Y = v => 274 - 3.7 * v, end = 2240;
        [[A, 46, 'With a map', ''], [B, 112, 'Eyes only', 'alt']].forEach(([L, y, name, c], k) => {
          const [x, , braking] = L[i], q = Math.min(x, end);
          g.text(10, y - 21, name, 'start'); g.draw('rect', {x: 10, y: y - 13, width: 620, height: 26, class: 'road'});
          g.draw('line', {x1: X(bend), x2: X(bend), y1: y - 15, y2: y + 15, style: 'stroke-width:3'});
          if (k && x < bend) g.draw('line', {x1: X(q), x2: Math.min(X(q) + 1.17 * sight, X(bend)), y1: y, y2: y, class: 'alt', style: 'stroke-width:2;stroke-dasharray:4 3'});
          g.truck(X(q), y, .72);
          if (braking) g.text(X(q) - 16, y + 30, `braking ${((k ? a2 : soft) / 9.81).toFixed(2)} g`, 'middle', 'tiny');
          g.path(L.slice(0, i + 1).filter(p => p[0] <= end).map(p => [X(p[0]), Y(p[1])]), 'trace ' + c);
        });
        g.text(X(bend), 18, 'hidden bend', 'middle', 'tiny');
        for (const v of [0, 10, 20]) { g.draw('line', {x1: 66, x2: 604, y1: Y(v), y2: Y(v), class: 'axis', style: 'opacity:.2'}); g.text(58, Y(v) + 5, v ? `${v} m/s` : '0', 'end', 'tiny'); }
        for (const x of [1800, 1900, 2000, 2100, 2200]) g.text(X(x), 292, `${x.toLocaleString('en-US')} m`, 'middle', 'tiny');
        const a = A[i][0], b = B[i][0];
        return b >= bend ? `Both make the bend at ${W.toFixed(1)} m/s. One braked at 0.10 g, the other at ${(a2 / 9.81).toFixed(2)} g.` : b >= bend - sight ? `The second truck sees the bend ${Math.round(bend - b)} m away. It must brake hard.` : a >= from ? 'The first truck is already slowing, for a bend that nobody can see yet.' : 'A bend waits behind a hillside. Only one truck knows.';
      }};
    },
    tenseconds() {
      let seed = 4242; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
      const dt = .05, N = 200, V = 25, vm = V * 1.006, rad = Math.PI / 180, hidden = t => t >= 4.8 && t < 6.6;
      const marks = [{name: 'overhead sign', map: 1118, at: 1118.12, k: 'sign'}, {name: 'pole', map: 1198, at: 1197.9, k: 'pole'}, {name: 'moved sign', map: 1236, at: 1240.5, k: 'moved'}];
      let s = 1002.4, b = 0, P = [9, 0, .008 ** 2], d = 1.3, th = 0, C = [1.5 ** 2, 0, (2 * rad) ** 2], S = 1000; const log = [], events = [];
      for (let i = 0; i <= N; i++) {
        const t = i * dt;
        if (i) {
          S += V * dt; const f = -vm * dt; s += vm * dt * (1 - b);
          P = [P[0] + 2 * f * P[1] + f * f * P[2] + .03 ** 2 * dt, P[1] + f * P[2], P[2]];
          const h = V * dt; d += h * th; C = [C[0] + 2 * h * C[1] + h * h * C[2] + .02 ** 2 * dt, C[1] + h * C[2], C[2] + (.25 * rad) ** 2 * dt];
        }
        if (i && i % 20 === 0) { const R = 36, y = S + 2.4 + .4 * gauss() - s, q = P[0] + R, k = [P[0] / q, P[1] / q]; s += k[0] * y; b += k[1] * y; P = [P[0] - k[0] * P[0], P[1] - k[0] * P[1], P[2] - k[1] * P[1]]; }
        for (const m of marks) if (S >= m.at - 40 && !m.seen) { m.seen = t; const z = m.at - S + .1 * gauss(), R = .12 ** 2 + .2 ** 2, y = m.map - z - s, q = P[0] + R, g2 = y * y / q, e = {t, name: m.name, z, pred: m.map - s, y, before: Math.sqrt(P[0]), gate: Math.sqrt(g2)};
          if (g2 < 9) { const k = [P[0] / q, P[1] / q]; e.K = k[0]; s += k[0] * y; b += k[1] * y; P = [P[0] - k[0] * P[0], P[1] - k[0] * P[1], P[2] - k[1] * P[1]]; e.after = Math.sqrt(P[0]); } else { e.rejected = true; e.after = e.before; } m.used = !e.rejected; events.push(e); }
        if (!hidden(t) && t >= .3) {
          for (const [j, z, R] of [[0, .18 + .05 * gauss(), .06 ** 2], [1, .3 * rad * gauss(), (.3 * rad) ** 2]]) {
            const y = z - (j ? th : d), q = (j ? C[2] : C[0]) + R, k = j ? [C[1] / q, C[2] / q] : [C[0] / q, C[1] / q]; d += k[0] * y; th += k[1] * y;
            C = j ? [C[0] - k[0] * C[1], C[1] - k[0] * C[2], C[2] - k[1] * C[2]] : [C[0] - k[0] * C[0], C[1] - k[0] * C[1], C[2] - k[1] * C[1]]; }
        }
        log.push({t, S, s, es: s - S, ss: Math.sqrt(P[0]), d, sd: Math.sqrt(C[0]), b});
      }
      return {seconds: 16, log, events, render(u, g) {
        const i = Math.round(u * N), q = log[i], X = v => 24 + 2.05 * (v - 995), Y = v => 66 - 11 * v, T = t => 74 + 53 * t, L = e => 262 - 34 * (Math.log10(e) + 2);
        g.draw('rect', {x: 10, y: 14, width: 620, height: 104, class: 'road'});
        g.draw('path', {d: `M10 ${Y(5.4 - 1)}H630`, class: 'mark'}); for (const l of [1.8, -1.8]) g.draw('path', {d: `M10 ${Y(l) + 0}H630`, class: 'mark dashed'});
        if (hidden(q.t)) g.draw('rect', {x: X(q.S) - 24, y: Y(-3.9) - 12, width: 74, height: 24, rx: 3, class: 'obstacle'});
        marks.forEach(m => { const x = X(m.map), c = m.k === 'moved' ? 'alt' : ''; g.draw('line', {x1: x, x2: x, y1: m.k === 'sign' ? 16 : 100, y2: 116, class: c, style: 'stroke-width:3'}); g.dot(x, m.k === 'sign' ? 16 : 100, 4.5, c);
          if (m.seen !== undefined && q.t >= m.seen && q.t < m.seen + 1) g.draw('line', {x1: X(q.S), y1: Y(0), x2: X(m.at), y2: m.k === 'sign' ? 40 : 102, class: 'alt', style: 'stroke-width:1.5;stroke-dasharray:4 3'}); });
        g.draw('ellipse', {cx: X(q.s), cy: Y(q.d), rx: Math.max(3, 2.05 * 2 * q.ss * 3), ry: Math.max(3, Math.min(46, 11 * 2 * q.sd)), class: 'cloud alt'});
        g.truck(X(q.S), Y(.18), .72);
        for (const [e, l] of [[10, '10 m'], [1, '1 m'], [.1, '10 cm'], [.01, '1 cm']]) { g.draw('line', {x1: T(0), x2: T(10), y1: L(e), y2: L(e), class: 'axis', style: 'opacity:.2'}); g.text(66, L(e) + 5, l, 'end', 'tiny'); }
        for (const t of [0, 2, 4, 6, 8, 10]) g.text(T(t), 284, `${t} s`, 'middle', 'tiny');
        g.path(log.slice(0, i + 1).map(r => [T(r.t), L(r.ss)]), 'trace alt'); g.path(log.slice(0, i + 1).map(r => [T(r.t), L(Math.min(10, r.sd))]), 'trace');
        g.text(626, L(q.ss) - 6, u > .93 ? 'along' : '', 'end'); g.text(626, L(q.sd) - 6, u > .93 ? 'sideways' : '', 'end');
        const e = events.filter(v => q.t >= v.t && q.t < v.t + 1).pop();
        return q.t < .3 ? 'A satellite fix gives a rough start: 3 m along the road.' : e ? (e.rejected ? `The next sign is ${Math.abs(e.y).toFixed(1)} m from where it should be. The map is doubted, and the sign is ignored.` : `The ${e.name} is found. Along the road: ${e.before.toFixed(2)} m becomes ${e.after.toFixed(2)} m.`)
          : hidden(q.t) ? `Another truck hides the lines. Sideways doubt grows to ${(100 * q.sd).toFixed(0)} cm.` : `Lines hold the truck to ${(100 * q.sd).toFixed(0)} cm sideways. Along the road it knows ${q.ss.toFixed(2)} m.`;
      }};
    },

    // Two trucks with the same poor position fix: one steers by it, one steers by the paint.
    relative() {
      let seed = 10; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
      for (let i = 0; i < 5; i++) rnd();
      const N = 300, fix = [0]; for (let i = 1; i <= N; i++) fix.push(fix[i - 1] * .985 + .27 * gauss());
      const drive = seen => { let y = 0, v = 0; const out = [0]; for (let i = 1; i <= N; i++) { v += .1 * (-1.1 * seen(y, i) - 1.9 * v); y += .1 * v * 3; out.push(y); } return out; };
      const byFix = drive((y, i) => y + fix[i]), byPaint = drive(y => y + .05 * gauss()), X = i => 60 + 520 * i / N, S = 9;
      return {seconds: 12, render(t, g) {
        const n = Math.max(1, Math.round(t * N));
        [['Steers by position on a map', byFix, 'alt', 62], ['Steers by the paint it sees', byPaint, '', 188]].forEach(([name, e, c, oy]) => {
          g.draw('rect', {x: 10, y: oy - 49, width: 620, height: 98, class: 'road'});
          for (const l of [-5.4, 5.4]) g.draw('path', {d: `M10 ${oy + S * l}H630`, class: 'mark'}); for (const l of [-1.8, 1.8]) g.draw('path', {d: `M10 ${oy + S * l}H630`, class: 'mark dashed'});
          g.path(e.slice(0, n + 1).map((v, i) => [X(i), oy - S * v]), 'trace' + (c ? ' alt' : ''));
          g.draw('ellipse', {cx: X(n) - 24, cy: oy - S * (e[n] + fix[n]), rx: 30, ry: 24, class: 'cloud ' + c, style: 'opacity:.16'});
          g.truck(X(n), oy - S * e[n], 1.45);
          g.text(14, oy + 66, name, 'start'); const off = Math.abs(e[n]); g.text(626, oy + 66, `${off.toFixed(1)} m from the center`, 'end', off > .5 ? 'warn' : 'faint');
        });
        return t < .12 ? 'Both trucks have the same poor position fix. The cloud shows where it puts them.' : t < .75 ? 'One follows its fix, and wanders with it. The other uses the lines in front of it.' : 'The same fix is still good enough to say: your exit is in two kilometers.';
      }};
    },

    // Aligning several drifting drives of one road with shared landmarks.
    stitch() {
      let seed = 33; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
      const K = 25, D = 5, truth = Array.from({length: K}, (_, k) => [40 + 22.5 * k, 112 + 38 * Math.sin(k / 4.2) - 8 * Math.cos(k / 2.4)]), marks = [1, 5, 9, 13, 17, 21, 24];
      const drives = Array.from({length: D}, () => { const bend = .0075 * gauss(), scale = 1 + .012 * gauss(), a0 = .04 * gauss(), p = [[truth[0][0] + 7 * gauss(), truth[0][1] + 14 * gauss()]], step = [];
        for (let k = 1; k < K; k++) { const a = a0 + bend * k, d = [truth[k][0] - truth[k - 1][0], truth[k][1] - truth[k - 1][1]]; step[k] = [scale * (d[0] * Math.cos(a) - d[1] * Math.sin(a)), scale * (d[0] * Math.sin(a) + d[1] * Math.cos(a))]; p[k] = [p[k - 1][0] + step[k][0], p[k - 1][1] + step[k][1]]; }
        return {p, step, fix: p.map((_, k) => [truth[k][0] + 9 * gauss(), truth[k][1] + 9 * gauss()])}; });
      const spread = P => { let s = 0, n = 0; marks.forEach(k => { const m = [0, 1].map(i => P.reduce((a, p) => a + p[k][i], 0) / D); P.forEach(p => { s += (p[k][0] - m[0]) ** 2 + (p[k][1] - m[1]) ** 2; n++; }); }); return Math.sqrt(s / n) / 9; };
      const frames = []; let P = drives.map(d => d.p.map(q => q.slice()));
      for (let it = 0; it <= 150; it++) {
        frames.push({it, P: P.map(p => p.map(q => q.slice())), s: spread(P)});
        const L = {}; marks.forEach(k => { L[k] = [0, 1].map(i => P.reduce((a, p) => a + p[k][i], 0) / D); });
        P.forEach((p, d) => { for (let k = 0; k < K; k++) { let w = .02, s = drives[d].fix[k].map(v => v * .02);
          if (k) { w += 4; s = s.map((v, i) => v + 4 * (p[k - 1][i] + drives[d].step[k][i])); } if (k < K - 1) { w += 4; s = s.map((v, i) => v + 4 * (p[k + 1][i] - drives[d].step[k + 1][i])); }
          if (L[k]) { w += 5; s = s.map((v, i) => v + 5 * L[k][i]); } p[k] = s.map((v, i) => p[k][i] + .16 * (v / w - p[k][i])); } }); }
      return {seconds: 11, render(t, g) {
        const u = Math.max(0, Math.min(1, (t - .15) / .7)), F = frames[Math.min(frames.length - 1, Math.floor(u * u * (frames.length - 1)))];
        g.draw('rect', {x: 6, y: 8, width: 628, height: 206, rx: 8, class: 'frame'});
        if (t > .1) marks.forEach(k => { for (let d = 1; d < D; d++) g.draw('line', {x1: F.P[0][k][0], y1: F.P[0][k][1], x2: F.P[d][k][0], y2: F.P[d][k][1], class: 'alt', style: 'stroke-width:1.6;opacity:.7'}); });
        F.P.forEach((p, d) => { g.path(p, 'drive'); marks.forEach(k => g.dot(p[k][0], p[k][1], 3.6, 'alt')); });
        g.text(14, 236, 'five drives of one road', 'start'); g.text(626, 236, `they disagree by ${F.s.toFixed(1)} m`, 'end', F.s > .6 ? 'warn' : 'faint');
        return t < .1 ? 'Five trucks drove the same road. Each believes a slightly different shape.' : u < 1 ? 'Dots are the same signs, seen by all. Pull them together, and bend each drive as little as possible.' : 'Now the drives agree, and what they saw can be merged.';
      }};
    },

    // A car without satellites finds itself on a street map from distance and turns alone.
    streets() {
      const V = [[30, 40], [150, 28], [290, 44], [430, 30], [600, 46], [24, 128], [172, 118], [282, 134], [452, 122], [606, 132], [36, 216], [150, 222], [300, 210], [440, 224], [598, 214]];
      const E = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [8, 9], [10, 11], [11, 12], [12, 13], [13, 14], [0, 5], [1, 6], [2, 7], [3, 8], [4, 9], [5, 10], [6, 11], [7, 12], [8, 13], [9, 14]];
      const next = V.map((_, i) => E.filter(e => e.includes(i)).map(e => e[0] === i ? e[1] : e[0]));
      const len = (a, b) => Math.hypot(V[b][0] - V[a][0], V[b][1] - V[a][1]), dir = (a, b) => Math.atan2(V[b][1] - V[a][1], V[b][0] - V[a][0]);
      const wrap = d => Math.atan2(Math.sin(d), Math.cos(d)), at = (a, b, s) => { const u = s / len(a, b); return [V[a][0] + (V[b][0] - V[a][0]) * u, V[a][1] + (V[b][1] - V[a][1]) * u]; };
      const route = [5, 6, 1, 2, 7, 12, 13, 8, 9], STEP = 6;
      let seg = 0, s = 40; const truth = [];
      while (seg < route.length - 1) { const a = route[seg], b = route[seg + 1]; truth.push({p: at(a, b, s), h: dir(a, b)}); s += STEP; if (s >= len(a, b)) { s -= len(a, b); seg++; } }
      let H = []; E.forEach(([a, b]) => [[a, b], [b, a]].forEach(([p, q]) => { for (let d = 3; d < len(p, q); d += 6) H.push({a: p, b: q, s: d, h0: dir(p, q), w: 1}); }));
      const frames = truth.map((t, k) => {
        if (k) { const out = new Map();
          H.forEach(q => { let list = [{...q, s: q.s + STEP}];
            if (list[0].s >= len(q.a, q.b)) { const rest = list[0].s - len(q.a, q.b), opts = next[q.b].filter(n => n !== q.a); list = opts.map(n => ({...q, a: q.b, b: n, s: rest, w: q.w / opts.length})); }
            list.forEach(r => { const e = wrap((dir(r.a, r.b) - r.h0) - (t.h - truth[0].h)) / .12; r.w *= Math.exp(-.45 * Math.min(4, e * e / 2));
              const key = [r.a, r.b, Math.round(r.s / 5), r.h0.toFixed(2)].join(); const o = out.get(key); if (o) o.w += r.w; else out.set(key, r); }); });
          H = [...out.values()]; }
        const top = Math.max(...H.map(q => q.w)); H = H.filter(q => q.w > top * 2e-3); const sum = H.reduce((a, q) => a + q.w, 0); H.forEach(q => { q.w /= sum; });
        const spots = new Map(); H.forEach(q => { const [x, y] = at(q.a, q.b, q.s), key = Math.round(x / 18) + ',' + Math.round(y / 18), o = spots.get(key) || {x: 0, y: 0, w: 0}; o.x += x * q.w; o.y += y * q.w; o.w += q.w; spots.set(key, o); });
        const list = [...spots.values()].map(o => [o.x / o.w, o.y / o.w, o.w]), m = Math.max(...list.map(o => o[2]));
        return {list, m, n: list.filter(o => o[2] > .12 * m).length};
      });
      return {seconds: 15, render(t, g) {
        const k = Math.min(truth.length - 1, Math.floor(t * truth.length)), F = frames[k], T = truth[k];
        g.draw('rect', {x: 6, y: 8, width: 628, height: 232, rx: 8, class: 'frame'});
        E.forEach(([a, b]) => g.draw('line', {x1: V[a][0], y1: V[a][1], x2: V[b][0], y2: V[b][1], class: 'street'}));
        g.car(T.p[0], T.p[1], T.h * 180 / Math.PI, 4.6);
        F.list.forEach(([x, y, w]) => { const u = w / F.m; if (u > .02) g.draw('circle', {cx: x, cy: y, r: 3 + 6 * Math.sqrt(u), class: 'alt', style: `opacity:${(.15 + .6 * u).toFixed(2)}`}); });
        const turns = truth.slice(1, k + 1).filter((q, i) => Math.abs(wrap(q.h - truth[i].h)) > .6).length;
        return F.n > 40 ? 'No satellite fix. The car could be on any street, facing either way.' : F.n > 2 ? `After ${turns} turn${turns === 1 ? '' : 's'}, only ${F.n} places on the map still fit the drive.` : `After ${turns} turns, one place is left. The shape of the drive gave it away.`;
      }};
    },

    // Ego speed from one radar scan: static returns follow a cosine of the viewing angle.
    doppler() {
      let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
      const Vx = 25, rad = Math.PI / 180, pts = [];
      for (let i = 0; i < 46; i++) { const a = -62 + 124 * (i + rnd() * .8) / 46, r = 60 + 120 * rnd(); pts.push({a, r, v: -Vx * Math.cos(a * rad) + .35 * gauss(), mv: 0}); }
      for (const [a, r, u] of [[-9, 120, 21], [-5, 125, 21], [14, 150, -24], [17, 146, -24]]) pts.push({a, r, v: (u - Vx) * Math.cos(a * rad) + .3 * gauss(), mv: u});
      pts.sort((p, q) => p.a - q.a);
      let best = 0, keep = []; pts.forEach(p => { const c = -p.v / Math.cos(p.a * rad), inl = pts.filter(q => Math.abs(q.v + c * Math.cos(q.a * rad)) < 1.2); if (inl.length > keep.length) { keep = inl; best = c; } });
      const est = -keep.reduce((s, p) => s + p.v * Math.cos(p.a * rad), 0) / keep.reduce((s, p) => s + Math.cos(p.a * rad) ** 2, 0);
      return {seconds: 9, render(t, g) {
        const O = [52, 126], S = 1.28, sweep = -64 + 128 * Math.min(1, t / .7), X = a => 372 + 244 * (a + 64) / 128, Y = v => 206 + 3.2 * v;
        g.draw('rect', {x: 6, y: 8, width: 300, height: 236, rx: 8, class: 'road'}); g.draw('rect', {x: 330, y: 8, width: 304, height: 236, rx: 8, class: 'frame'});
        const b = sweep * rad; if (t < .7) g.draw('path', {d: `M${O[0]} ${O[1]}L${O[0] + 250 * Math.cos(b - .05)} ${O[1] + 250 * Math.sin(b - .05)}L${O[0] + 250 * Math.cos(b + .05)} ${O[1] + 250 * Math.sin(b + .05)}Z`, class: 'cone', style: 'opacity:.3'});
        for (const v of [0, -25, -50]) { g.draw('line', {x1: X(-64), x2: X(64), y1: Y(v), y2: Y(v), class: 'axis', style: 'opacity:.25'}); g.text(X(-64) - 6, Y(v) + 5, String(-v), 'end', 'tiny'); }
        g.text(346, 236, 'closing speed, m/s', 'start', 'faint'); g.text(624, 236, 'viewing angle', 'end', 'faint');
        pts.forEach(p => { if (p.a > sweep) return; const x = O[0] + S * p.r * Math.cos(p.a * rad), y = O[1] + S * p.r * Math.sin(p.a * rad); if (y < 14 || y > 238 || x > 300) return;
          const c = Math.cos(p.a * rad), sn = Math.sin(p.a * rad), l = p.v * .8; g.draw('line', {x1: x, y1: y, x2: x + l * c, y2: y + l * sn, class: p.mv ? 'alt' : '', style: 'stroke-width:2'}); g.dot(x, y, 3.4, p.mv ? 'alt' : ''); });
        pts.forEach(p => { if (p.a <= sweep) g.dot(X(p.a), Y(p.v), 3.4, p.mv ? 'alt' : ''); });
        g.car(O[0] - 8, O[1], 0, 6.5);
        if (t > .74) g.path(Array.from({length: 65}, (_, i) => -64 + 2 * i).map(a => [X(a), Y(-est * Math.cos(a * rad))]), 'trace');
        return t < .7 ? 'The radar sweeps once. Each echo carries the speed at which that thing comes closer.' : t < .76 ? 'Things fixed to the ground fall on one smooth curve. Moving cars do not.' : `The top of the curve is the car's own speed: ${est.toFixed(1)} m/s, from a single scan.`;
      }};
    },

    // Many drives averaged: random error shrinks, shared error stays.
    fleet() {
      let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
      const N = 100, sd = .6, bias = .08, off = Array.from({length: N}, () => [bias + sd * gauss(), .02 * gauss()]), mean = []; off.reduce((s, o, i) => { s += o[0]; mean[i] = s / (i + 1); return s; }, 0);
      const rms = n => Math.sqrt(sd * sd / n + bias * bias), Y0 = 108, S = 34, lane = x => 18 * Math.sin((x - 20) / 120);
      return {seconds: 11, render(t, g) {
        const n = Math.max(1, Math.min(N, Math.round(Math.pow(N, t / .92))));
        g.draw('rect', {x: 6, y: 8, width: 376, height: 200, rx: 8, class: 'road'}); g.draw('rect', {x: 402, y: 8, width: 232, height: 200, rx: 8, class: 'frame'});
        const line = d => Array.from({length: 37}, (_, i) => 10 + 10 * i).map(x => [x, Math.max(12, Math.min(204, Y0 + lane(x) - S * (d[0] + d[1] * (x - 190) / 40)))]);
        off.slice(0, n).forEach(d => g.draw('path', {d: 'M' + line(d).map(p => p.map(v => v.toFixed(1)).join(' ')).join('L'), class: 'pass'}));
        g.path(line([0, 0]), 'truthline'); g.path(line([mean[n - 1], 0]), 'trace alt');
        const X = v => 440 + 88 * Math.log10(v), Y = e => 176 - 128 * (Math.log10(e) + 1.4) / 1.4;
        g.path([1, 2, 4, 8, 16, 32, 64, 100].map(v => [X(v), Y(rms(v))]), 'trace'); g.dot(X(n), Y(rms(n)), 6, 'alt');
        g.draw('line', {x1: X(1), x2: X(100), y1: Y(bias), y2: Y(bias), class: 'axis dashed', style: 'opacity:.6'}); g.text(X(100), Y(bias) + 18, 'shared error', 'end', 'faint');
        g.text(416, 30, 'expected error', 'start', 'faint'); g.text(X(100), 226, '100 drives', 'end', 'faint'); g.text(X(1), 226, '1', 'start', 'faint');
        g.text(14, 226, `${n} drive${n > 1 ? 's' : ''}`, 'start');
        return n < 6 ? 'One cheap car draws the lane line badly.' : n < 60 ? `${n} cars disagree at random, and their average closes in on the truth.` : 'More cars stop helping. What is left is the error that all of them share.';
      }};
    },

    // A stale map against fresh evidence, fused with and without the possibility of change.
    stale() {
      const sp = .1, se = .15, pc = .02, wide = 1.5, N = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
      const fuse = (m, a, b) => (m / (b * b)) / (1 / (a * a) + 1 / (b * b));
      return {seconds: 10, render(t, g) {
        const z = t < .3 ? .05 * Math.sin(t * 40) : 1.3 * Math.min(1, (t - .3) / .5), keep = (1 - pc) * N(z, 0, Math.hypot(sp, se)), moved = pc * N(z, 0, Math.hypot(wide, se)), p = moved / (keep + moved);
        const naive = fuse(z, sp, se), wise = (1 - p) * naive + p * fuse(z, wide, se), X = v => 190 + 150 * v;
        [['Trusts the map', naive, 'alt', 60], ['Doubts the map', wise, '', 160]].forEach(([name, e, c, y]) => {
          g.draw('rect', {x: 10, y: y - 34, width: 620, height: 64, class: 'road'});
          g.draw('rect', {x: X(0) - 3, y: y - 34, width: 6, height: 64, class: 'token'}); g.draw('rect', {x: X(z) - 3, y: y - 34, width: 6, height: 64, class: 'paint'});
          g.car(X(e), y, -90, 9.5, ''); g.draw('line', {x1: X(e), x2: X(e), y1: y - 40, y2: y - 25, class: c, style: 'stroke-width:4'});
          g.text(622, y + 4, name, 'end');
        });
        g.text(X(0) - 8, 16, 'line on the map', 'end', 'faint'); if (z > .5) g.text(X(z) + 8, 18, 'line on the road', 'start', 'faint');
        return t < .3 ? 'The road and the map agree. Both cars follow the line.' : p < .5 ? 'The road was repainted. The line has moved, and doubt begins to grow.'
          : `Chance that the map is old: ${(100 * p).toFixed(0)}%. The first car drives between two truths, where there is no line at all.`;
      }};
    },

    // Which cameras see a patch of ground? Fields of view are approximate.
    query() {
      const S = 7.4, O = [210, 150], P = (x, y) => [O[0] + S * x, O[1] - S * y], deg = Math.PI / 180;
      const cams = [['windshield', .4, 0, 0, 60], ['left pillar', -.3, .8, 58, 45], ['right pillar', -.3, -.8, -58, 45],
        ['left fender', 1.1, .95, 146, 37.5], ['right fender', 1.1, -.95, -146, 37.5], ['rear', -2.3, 0, 180, 65]];
      const path = [[17, 1], [12, 8], [3, 9.5], [-7, 9], [-15, 3], [-13, -6], [-2, -9.5], [8, -8]];
      return {seconds: 14, render(t, g) {
        const u = t * (path.length - 1), k = Math.min(path.length - 2, Math.floor(u)), e = (1 - Math.cos((u - k) * Math.PI)) / 2;
        const q = [0, 1].map(i => path[k][i] * (1 - e) + path[k + 1][i] * e);
        const w = cams.map(([, x, y, a, h]) => { let d = Math.atan2(q[1] - y, q[0] - x) / deg - a; d = ((d + 540) % 360) - 180;
          return Math.abs(d) < h ? Math.cos(d / h * Math.PI / 2) + .08 : 0; });
        const sum = w.reduce((a, b) => a + b, 0) || 1;
        g.draw('rect', {x: 10, y: 10, width: 400, height: 280, rx: 8, class: 'road'});
        for (let x = -26; x <= 26; x += 4) for (let y = -18; y <= 18; y += 4) g.draw('rect', {x: P(x, y)[0] - 1, y: P(x, y)[1] - 1, width: 2, height: 2, class: 'token'});
        cams.forEach(([, x, y, a, h], i) => { if (!w[i]) return; const pts = [P(x, y)];
          for (let b = -h; b <= h; b += 6) pts.push(P(x + 16.5 * Math.cos((a + b) * deg), y + 16.5 * Math.sin((a + b) * deg)));
          g.draw('path', {d: 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z', class: 'cone', style: `opacity:${(.08 + .3 * w[i] / sum).toFixed(2)}`}); });
        g.car(...O, 0, S);
        const Q = P(...q);
        cams.forEach(([, x, y], i) => { if (w[i]) { const c = P(x, y); g.draw('line', {x1: Q[0], y1: Q[1], x2: c[0], y2: c[1], class: 'alt', style: `stroke-width:${(1 + 5 * w[i] / sum).toFixed(1)}`}); g.dot(...c, 4, 'alt'); } });
        g.draw('rect', {x: Q[0] - 11, y: Q[1] - 11, width: 22, height: 22, rx: 3, class: 'patch'});
        g.text(430, 30, 'Who answers?', 'start');
        cams.forEach(([name], i) => { const y = 58 + i * 38; g.text(430, y, name, 'start'); g.draw('rect', {x: 430, y: y + 7, width: 190, height: 8, rx: 4, class: 'token'});
          if (w[i]) g.draw('rect', {x: 430, y: y + 7, width: Math.max(8, 190 * w[i] / sum), height: 8, rx: 4, class: 'heat alt'}); });
        const seen = cams.filter((_, i) => w[i]).map(c => c[0]);
        return seen.length > 1 ? `This patch of ground blends what the ${seen.join(' and ')} cameras saw.` : `Only the ${seen[0]} camera sees this patch of ground.`;
      }};
    },

    // The same overpass on a flat map and in a volume.
    lift() {
      const NX = 17, NY = 8, deck = x => x >= 9 && x <= 11, ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      const s = 12.2, iso = (x, y, z) => [452 + (x - y) * .866 * s, 78 + (x + y) * .5 * s - z * s];
      const poly = (g, P, c, o = 1) => g.draw('path', {d: 'M' + P.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z', class: c, style: `opacity:${o}`});
      const cube = (g, x, y, z, c, h = 1) => { const p = (a, b, d) => iso(x + a, y + b, z + d);
        poly(g, [p(0, 1, 0), p(1, 1, 0), p(1, 1, h), p(0, 1, h)], 'vox left ' + c); poly(g, [p(1, 0, 0), p(1, 1, 0), p(1, 1, h), p(1, 0, h)], 'vox right ' + c); poly(g, [p(0, 0, h), p(1, 0, h), p(1, 1, h), p(0, 1, h)], 'vox top ' + c); };
      return {seconds: 10, render(t, g) {
        const other = 14.5 - 15 * t, egoFlat = Math.min(5.2, 17 * t), ego = 17 * t - 1, C = 17, X = x => 12 + C * x, Y = y => 44 + C * y;
        g.text(12, 24, 'Flat map: one answer', 'start'); g.text(340, 24, 'Volume: one at each height', 'start');
        g.draw('rect', {x: X(0), y: Y(0), width: C * NX, height: C * NY, class: 'road'});
        for (let x = 0; x < NX; x++) for (let y = 0; y < NY; y++) if (deck(x)) g.draw('rect', {x: X(x) + .7, y: Y(y) + .7, width: C - 1.4, height: C - 1.4, class: 'heat', style: 'opacity:.65'});
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = other + i; if (x > -1 && x < NX - 1 && !deck(Math.round(x))) g.draw('rect', {x: Math.max(X(0), X(x)), y: Y(1 + j) + .7, width: C - 1.4, height: C - 1.4, class: 'heat alt', style: 'opacity:.65'}); }
        g.car(X(egoFlat) + 20, Y(5) + C, 0, 9);
        if (egoFlat >= 5.2) g.text(X(egoFlat) + 18, Y(8) - 3, 'wall?', 'middle', 'warn');
        poly(g, [iso(0, 0, 0), iso(NX, 0, 0), iso(NX, NY, 0), iso(0, NY, 0)], 'road');
        const list = [];
        for (let x = 9; x <= 11; x++) { for (let y = 0; y < NY; y++) list.push([x, y, 3.2, '', .7]); for (const y of [0, NY - 1]) for (let z = 0; z < 3; z++) list.push([x, y, z, '', z === 2 ? 1.2 : 1]); }
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { if (other + i > -.5 && other + i < NX - 1) list.push([other + i, 1 + j, 0, 'alt', 1]); if (ego + i > -.5 && ego + i < NX - 1) list.push([ego + i, 5 + j, 0, 'ego', .9]); }
        const under = q => q[2] < 3 ? 0 : 1;
        list.sort((a, b) => under(a) - under(b) || (a[0] + a[1] + a[2] * .5) - (b[0] + b[1] + b[2] * .5)).forEach(q => cube(g, ...q));
        if (other > 1 && (other < 6.5 || other > 11.8)) { const a = iso(other + .2, 2, 1.3), b = iso(other - 3, 2, 1.3); g.draw('path', {d: `M${a}L${b}`, class: 'flow'}); g.dot(b[0], b[1], 4, 'alt'); }
        g.text(340, 246, 'orange: moving', 'start', 'faint'); g.text(12, 206, 'the bridge fills these cells', 'start', 'faint');
        return t < .3 ? 'A bridge crosses the road ahead.' : t < .55 ? 'Seen from above, a bridge and a wall fill the same cells.' : 'With height, the space under the bridge is free, and the car drives through.';
      }};
    },

    // A turning bus as one rigid box, then as filled cells, with the same car behind it.
    occupancy() {
      const W = 2.55, A = 9.5, B = 8, S = 8.4, cell = .55, hinge = 43;
      const rect = (x, y, a, len) => { const c = Math.cos(a), s = Math.sin(a);
        return [[0, -W / 2], [len, -W / 2], [len, W / 2], [0, W / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
      const inside = (p, q) => q.every((a, i) => { const b = q[(i + 1) % 4]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0; });
      const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      return {seconds: 10, render(t, g) {
        const bend = .95 * ease(t / .4), parts = [rect(hinge, 0, bend, A), rect(hinge, 0, Math.PI, B)], all = parts[0].concat(parts[1]);
        const h = bend / 2, along = p => p[0] * Math.cos(h) + p[1] * Math.sin(h), across = p => -p[0] * Math.sin(h) + p[1] * Math.cos(h);
        const lo = [Math.min(...all.map(along)), Math.min(...all.map(across))], hi = [Math.max(...all.map(along)), Math.max(...all.map(across))];
        const box = [[lo[0], lo[1]], [hi[0], lo[1]], [hi[0], hi[1]], [lo[0], hi[1]]].map(([a, b]) => [a * Math.cos(h) - b * Math.sin(h), a * Math.sin(h) + b * Math.cos(h)]);
        const drive = 6 + 62 * t, stop = 6 + 21.5 * ease(t / .55) ;
        [['One box', 0], ['Filled cells', 1]].forEach(([name, k]) => {
          const oy = 58 + k * 142, P = p => [14 + S * p[0], oy + S * p[1]];
          g.draw('rect', {x: 10, y: oy - 48, width: 620, height: 64, class: 'road'});
          g.draw('path', {d: `M${P([44, 0])[0]} ${oy + 15}V${oy + 80}H${P([55, 0])[0]}V${oy + 15}Z`, class: 'road'});
          g.draw('line', {x1: 10, x2: 630, y1: oy - 16, y2: oy - 16, class: 'axis dashed', style: 'opacity:.6'});
          if (k === 0) g.draw('path', {d: 'M' + box.map(P).map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z', class: 'cloud alt'});
          else for (let x = hinge - 9; x < hinge + 11; x += cell) for (let y = -2.2; y < 10; y += cell)
            if (parts.some(q => inside([x + cell / 2, y + cell / 2], q))) { const c = P([x, y]); g.draw('rect', {x: c[0] + .4, y: c[1] + .4, width: S * cell - .8, height: S * cell - .8, class: 'heat', style: 'opacity:.6'}); }
          parts.forEach(q => g.path(q.concat([q[0]]).map(P), 'trace' + (k ? '' : ' alt')));
          const c = P([k ? drive : stop, -3.75]);
          g.car(c[0], c[1], 0, S);
          g.text(20, oy + 42, name, 'start');
          if (k === 0 && t > .5) g.text(c[0] - 26, c[1] + 5, 'stuck', 'end', 'warn');
        });
        return t < .12 ? 'A long bus starts to turn right. A car comes up in the next lane.'
          : t < .55 ? 'The bus bends. The box cannot, so its corner swings into the next lane.' : 'The box says the lane is blocked. The cells show that it was free all along.';
      }};
    },

    // A lane graph written word by word onto a road, after the scheme shown at AI Day 2022.
    lanes() {
      const line = (a, b) => u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const curve = (a, c, b) => u => [0, 1].map(i => (1 - u) ** 2 * a[i] + 2 * u * (1 - u) * c[i] + u * u * b[i]);
      const W = [
        ['start', null, 'Put a first point on the lane.', [70, 128]],
        ['continue', line([70, 128], [230, 128]), 'Continue. The lane reaches the stop line.', [230, 128]],
        ['continue', line([230, 128], [400, 128]), 'Continue, straight across the intersection.', [400, 128]],
        ['continue', line([400, 128], [585, 128]), 'Continue, out the other side.', [585, 128]],
        ['fork 1', curve([230, 128], [338, 128], [338, 58]), 'Go back to point 1 and fork: a left turn.', [338, 58]],
        ['continue', line([338, 58], [338, 18]), 'Continue the left turn.', [338, 18]],
        ['fork 1', curve([230, 128], [292, 128], [292, 170]), 'Fork from point 1 again: a right turn.', [292, 170]],
        ['continue', line([292, 170], [292, 206]), 'Continue the right turn.', [292, 206]],
        ['end', null, 'Full stop. The map is a sentence of nine words.', null]];
      const lab = [[0, -13], [-4, -13], [0, 24], [0, -13], [18, 5], [18, 8], [-18, 5], [-18, 5]];
      return {seconds: 15, render(t, g) {
        const u = Math.min(W.length - .001, t * W.length * 1.02), n = Math.floor(u), f = Math.min(1, (u - n) * 1.5);
        g.draw('path', {d: 'M10 82H270V10H360V82H630V146H360V214H270V146H10Z', class: 'road'});
        for (const d of ['M10 114H262', 'M368 114H630', 'M315 10V74', 'M315 154V214']) g.draw('path', {d, class: 'mark dashed'});
        g.draw('path', {d: 'M262 116V144', class: 'mark thick'});
        g.car(38, 128, 0, 7);
        W.slice(0, n + 1).forEach(([word, shape], i) => { if (!shape) return; const m = i === n ? f : 1, pts = [];
          for (let k = 0; k <= 24; k++) pts.push(shape(m * k / 24)); g.path(pts, 'lane' + (word === 'fork 1' || i === 5 || i === 7 ? ' alt' : '')); });
        W.slice(0, n + 1).forEach(([word, , , p], i) => { if (!p || (i === n && f < 1 && i)) return; g.dot(...p, 7, i > 3 ? 'alt' : ''); g.text(p[0] + lab[i][0], p[1] + lab[i][1], String(i)); });
        let x = 12;
        W.forEach(([word], i) => { const w = 16 + word.length * 6.7; if (i <= n) {
          g.draw('rect', {x, y: 234, width: w, height: 28, rx: 6, class: 'word' + (i === n ? ' on' : '') + (word === 'fork 1' ? ' alt' : '')});
          g.draw('text', {x: x + w / 2, y: 252.5, 'text-anchor': 'middle', style: 'font-size:13px'}, word); } x += w + 5; });
        return W[n][2];
      }};
    },

    // The same nudges on two roads: a driver who only copied, and one who practiced recovering.
    compound() {
      const N = 200, gust = [[24, .16], [70, .1], [112, .12]], push = i => gust.reduce((a, [c, h]) => a + h * Math.exp(-(((i - c) / 5) ** 2)) / 5, 0);
      const a = [0], b = [0];
      for (let i = 1; i <= N; i++) { a.push(Math.min(2.6, a[i - 1] * 1.021 + push(i))); b.push(b[i - 1] * .93 + push(i) * 1.6); }
      const out = a.findIndex(e => e > 1.4), X = i => 34 + 560 * i / N;
      return {seconds: 11, render(t, g) {
        const n = Math.round(t * N);
        [['Only copied good driving', a, 'alt', 62], ['Also practiced recovering', b, '', 186]].forEach(([name, e, c, oy]) => {
          const Y = v => oy - 27 * v;
          g.draw('rect', {x: 10, y: oy - 34, width: 620, height: 68, class: 'road'});
          g.draw('line', {x1: 10, x2: 630, y1: oy, y2: oy, class: 'axis dashed', style: 'opacity:.35'});
          gust.forEach(([k]) => { if (n > k - 8) g.draw('path', {d: `M${X(k)} ${oy + 31}v-15m-5 6l5 -6l5 6`, class: 'gust', style: `opacity:${Math.abs(n - k) < 14 ? 1 : .3}`}); });
          const end = c ? Math.min(n, a.findIndex(v => v > 1.75)) : n;
          g.path(e.slice(0, end + 1).map((v, i) => [X(i), Y(v)]), 'trace' + (c ? ' alt' : ''));
          const slope = end ? Math.atan2(Y(e[end]) - Y(e[Math.max(0, end - 3)]), X(3) - X(0)) : 0;
          g.car(X(end), Y(e[end]), slope * 180 / Math.PI, 6.5, c);
          g.text(14, oy + 53, name, 'start');
          if (c && n > out) g.text(X(end) + 26, Y(e[end]) + 5, 'off the road', 'start', 'warn');
        });
        return n < 40 ? 'The same small push hits both cars.' : n < out ? 'One corrects it. The other has never seen this position, so the error grows.'
          : 'Small errors lead to unfamiliar places, and unfamiliar places lead to larger errors.';
      }};
    },

    // Exact probability flow from noise to points on a car outline, computed in closed form.
    denoise() {
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
      const body = [[-1.7, .3], [-1.7, -.1], [-1.05, -.2], [-.55, -.68], [.45, -.68], [.95, -.18], [1.65, -.05], [1.7, .3], [-1.7, .3]], X = [];
      for (let i = 0; i + 1 < body.length; i++) { const [a, b] = [body[i], body[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .075);
        for (let k = 0; k < n; k++) X.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      for (const cx of [-1, 1]) for (let k = 0; k < 16; k++) X.push([cx + .3 * Math.cos(k * Math.PI / 8), .33 + .3 * Math.sin(k * Math.PI / 8)]);
      const N = 230, STEPS = 40, path = [Array.from({length: N}, () => [gauss(), gauss()])];
      const guess = (z, t) => { let s = 0, a = 0, b = 0; const d = X.map(x => ((z[0] - (1 - t) * x[0]) ** 2 + (z[1] - (1 - t) * x[1]) ** 2) / (2 * t * t)), m = Math.min(...d);
        X.forEach((x, k) => { const w = Math.exp(m - d[k]); s += w; a += w * x[0]; b += w * x[1]; }); return [a / s, b / s]; };
      for (let i = 0; i < STEPS; i++) { const t = 1 - i / STEPS; path.push(path[i].map(z => { const x = guess(z, t); return [z[0] - (z[0] - x[0]) / t / STEPS, z[1] - (z[1] - x[1]) / t / STEPS]; })); }
      const first = path[0].map(z => guess(z, 1)), last = path[STEPS], mix = (a, b, u) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * u, p[1] + (b[i][1] - p[1]) * u]);
      return {seconds: 11, render(t, g) {
        const s = Math.max(0, Math.min(1, (t - .08) / .8)) * STEPS, i = Math.min(STEPS - 1, Math.floor(s)), jump = Math.max(0, Math.min(1, (t - .08) / .06));
        [['Many small steps', mix(path[i], path[i + 1], s - i), Math.min(STEPS, Math.ceil(s))], ['One careless jump', mix(path[0], first, jump), jump > 0 ? 1 : 0], ['One mean-flow jump', mix(path[0], last, jump), jump > 0 ? 1 : 0]].forEach(([name, pts, n], k) => {
          const cx = 110 + k * 210;
          g.draw('rect', {x: cx - 98, y: 8, width: 196, height: 160, rx: 8, class: 'frame'});
          pts.forEach(p => { if (Math.abs(p[0]) < 2.7 && Math.abs(p[1]) < 2.15) g.dot(cx + 35 * p[0], 88 + 35 * p[1], k === 1 ? 2.3 + 2.2 * jump : 2.3, k === 1 ? 'alt' : ''); });
          g.text(cx, 192, name); g.text(cx, 214, n === 1 ? 'used once' : `used ${n} times`, 'middle', 'faint');
        });
        return t < .08 ? 'All three start from the same noise.' : s < STEPS ? 'Small steps are still working. The careless jump has landed on the average of everything, which is nothing.'
          : 'Mean flow learned where the small steps would end, so it gets there at once.';
      }};
    },

    // Tracking a car that brakes behind a truck: a causal filter against a smoother that sees the whole clip.
    hindsight() {
      let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
      const N = 100, dt = .1, q = 5, R = .16, A = 26, B = 47, truth = [[2, 12]];
      for (let i = 1; i <= N; i++) { const [x, v] = truth[i - 1], a = x > A + 2 && v > 4.5 ? -5 : 0; truth.push([x + v * dt, v + a * dt]); }
      const F = [], Pp = [], Xp = []; let x = [2, 12], P = [1, 0, 4];
      for (let i = 0; i <= N; i++) {
        if (i) { x = [x[0] + x[1] * dt, x[1]]; P = [P[0] + 2 * dt * P[1] + dt * dt * P[2] + q * dt ** 3 / 3, P[1] + dt * P[2] + q * dt * dt / 2, P[2] + q * dt]; }
        Xp.push(x.slice()); Pp.push(P.slice());
        if (truth[i][0] < A || truth[i][0] > B) { const y = truth[i][0] + Math.sqrt(R) * gauss() - x[0], s = P[0] + R, k = [P[0] / s, P[1] / s]; x = [x[0] + k[0] * y, x[1] + k[1] * y]; P = [P[0] - k[0] * P[0], P[1] - k[0] * P[1], P[2] - k[1] * P[1]]; }
        F.push({x: x.slice(), P: P.slice()});
      }
      const Z = []; Z[N] = F[N];
      for (let i = N - 1; i >= 0; i--) { const f = F[i], p = Pp[i + 1], D = p[0] * p[2] - p[1] * p[1], a = f.P[0] + dt * f.P[1], b = f.P[1], c = f.P[1] + dt * f.P[2], d = f.P[2];
        const G = [(a * p[2] - b * p[1]) / D, (b * p[0] - a * p[1]) / D, (c * p[2] - d * p[1]) / D, (d * p[0] - c * p[1]) / D], e = [Z[i + 1].x[0] - Xp[i + 1][0], Z[i + 1].x[1] - Xp[i + 1][1]], U = [Z[i + 1].P[0] - p[0], Z[i + 1].P[1] - p[1], Z[i + 1].P[2] - p[2]];
        Z[i] = {x: [f.x[0] + G[0] * e[0] + G[1] * e[1], f.x[1] + G[2] * e[0] + G[3] * e[1]], P: [f.P[0] + G[0] * G[0] * U[0] + 2 * G[0] * G[1] * U[1] + G[1] * G[1] * U[2],
          f.P[1] + G[0] * G[2] * U[0] + (G[0] * G[3] + G[1] * G[2]) * U[1] + G[1] * G[3] * U[2], f.P[2] + G[2] * G[2] * U[0] + 2 * G[2] * G[3] * U[1] + G[3] * G[3] * U[2]]}; }
      return {seconds: 11, render(t, g) {
        const i = Math.round(t * N), [tx] = truth[i], hid = tx >= A && tx <= B, S = 8.6, X = v => 16 + S * v;
        [['In the car: only the past', F, 'alt', 58], ['On the server: the whole clip', Z, '', 178]].forEach(([name, e, c, oy]) => {
          g.draw('rect', {x: 10, y: oy - 40, width: 620, height: 78, class: 'road'});
          g.draw('path', {d: `M10 ${oy - 1}H630`, class: 'mark dashed'});
          g.car(X(tx), oy - 21, 0, S, hid ? 'ghost' : '');
          const m = X(e[i].x[0]), w = Math.max(10, S * 2 * Math.sqrt(Math.max(0, e[i].P[0])));
          g.draw('ellipse', {cx: m, cy: oy - 21, rx: w, ry: 14, class: 'cloud ' + c}); g.dot(m, oy - 21, 4, c);
          g.draw('rect', {x: X(A), y: oy + 3, width: S * (B - A), height: 26, rx: 4, class: 'obstacle'}); g.text(X((A + B) / 2), oy + 21, 'parked truck');
          g.text(16, oy + 56, name, 'start'); g.text(624, oy + 56, `off by ${Math.abs(e[i].x[0] - tx).toFixed(1)} m`, 'end', Math.abs(e[i].x[0] - tx) > 1.2 ? 'warn' : 'faint');
        });
        return !hid && tx < A ? 'Both follow the car while it can be seen.' : hid ? 'Hidden, the car brakes. The filter guesses on. The server already knows where it will come out.'
          : 'The answer worked out later becomes the lesson for the network in the car.';
      }};
    },

    // Reward-weighted learning of a pass around a stopped truck.
    practice() {
      let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()), smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      const T0 = 38, T1 = 48, L = 72, D = 17, lat = (p, x) => p[0] * (smooth((x - p[1]) / D) - smooth((x - T1 - 4) / D));
      const score = p => { let hit = false, off = false; for (let x = 0; x <= L; x++) { const y = lat(p, x); if (x > T0 - 2.4 && x < T1 + 2.4 && y < 2.55) hit = true; if (y > 4.6 || y < -.9) off = true; }
        return {hit, off, r: (hit ? -3 : 0) + (off ? -3 : 0) - .22 * Math.abs(p[0])}; };
      const rounds = []; let mu = [1, 21], sd = [2, 5];
      for (let k = 0; k < 8; k++) {
        const runs = Array.from({length: 26}, () => { const p = [mu[0] + sd[0] * gauss(), Math.max(4, mu[1] + sd[1] * gauss())]; return {p, ...score(p)}; });
        rounds.push(runs); const w = runs.map(q => Math.exp(q.r / .7)), W = w.reduce((a, b) => a + b), avg = f => runs.reduce((a, q, i) => a + w[i] * f(q.p), 0) / W;
        const m = [avg(p => p[0]), avg(p => p[1])], v = [avg(p => (p[0] - m[0]) ** 2), avg(p => (p[1] - m[1]) ** 2)];
        mu = mu.map((a, i) => a + .75 * (m[i] - a)); sd = sd.map((a, i) => Math.max([.16, 1.2][i], Math.sqrt(.5 * a * a + .5 * v[i])));
      }
      const good = rounds.map(r => r.filter(q => !q.hit && !q.off).length / r.length);
      return {seconds: 13, render(t, g) {
        const u = Math.min(7.999, t * 8), k = Math.floor(u), f = Math.min(1, (u - k) * 1.6), X = x => 18 + 8.4 * x, Y = y => 104 - 14 * y;
        g.draw('rect', {x: 10, y: 28, width: 620, height: 100, class: 'road'});
        g.draw('path', {d: `M10 ${Y(1.8)}H630`, class: 'mark dashed'});
        g.draw('rect', {x: X(T0), y: Y(1.25), width: X(T1) - X(T0), height: 35, rx: 3, class: 'obstacle'}); g.text((X(T0) + X(T1)) / 2, Y(0) + 5, 'truck');
        rounds[k].forEach(q => { const bad = q.hit || q.off, pts = []; for (let x = 0; x <= L * f; x++) { pts.push([X(x), Math.max(16, Math.min(140, Y(lat(q.p, x))))]); if (q.hit && x > T0 - 2.4 && lat(q.p, x) < 2.55) break; }
          if (pts.length > 1) g.path(pts, 'try' + (bad ? ' alt' : '')); });
        g.car(X(0) + 8, Y(0), 0, 7.6);
        g.text(18, 168, 'Safe tries, by round', 'start');
        good.forEach((v, i) => { const x = 226 + i * 50; g.draw('rect', {x, y: 152, width: 40, height: 44, rx: 3, class: 'token'});
          if (i < k || (i === k && f >= 1)) { g.draw('rect', {x, y: 196 - 44 * v, width: 40, height: 44 * v, rx: 3, class: 'heat'}); g.text(x + 20, 214, `${Math.round(100 * v)}%`, 'middle', 'tiny'); } });
        return k === 0 ? 'Round 1. The network tries many ways past the truck. Most of them fail, and nothing is harmed.'
          : k < 7 ? `Round ${k + 1}. Tries that earned more reward are made more likely.` : 'Round 8. What is left is a habit: move over early, by enough and no more.';
      }};
    },

    // Forty drives around a crate, half on each side: a least-squares fit against a two-component mixture.
    average() {
      let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()), smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      const L = 72, C = 38, bump = x => smooth((x - 12) / 17) - smooth((x - 47) / 17);
      const D = Array.from({length: 40}, (_, i) => (i % 20 < 11 ? 1 : -1) * 2.75 + .3 * gauss()), mean = D.reduce((a, b) => a + b) / D.length;
      let m = [1, -1], s = [1, 1], w = [.5, .5];
      for (let k = 0; k < 60; k++) {
        const r = D.map(d => { const p = m.map((c, j) => w[j] / s[j] * Math.exp(-(((d - c) / s[j]) ** 2) / 2)), q = p[0] + p[1]; return p.map(v => v / q); });
        m = m.map((_, j) => { const n = r.reduce((a, v) => a + v[j], 0); w[j] = n / D.length; return r.reduce((a, v, i) => a + v[j] * D[i], 0) / n; });
        s = s.map((_, j) => Math.sqrt(r.reduce((a, v, i) => a + v[j] * (D[i] - m[j]) ** 2, 0) / (w[j] * D.length)));
      }
      const best = w[0] > w[1] ? 0 : 1;
      return {seconds: 10, render(t, g) {
        const f = Math.min(1, t / .25), u = Math.max(0, Math.min(1, (t - .3) / .6)), X = x => 16 + 8.4 * x;
        let hit = false;
        [['Learned one answer: the average', mean, 'alt', 58], ['Learned the odds of each answer', m[best], '', 192]].forEach(([name, A, c, oy]) => {
          const Y = y => oy - 10.5 * y;
          g.draw('rect', {x: 10, y: oy - 48, width: 620, height: 96, class: 'road'});
          D.forEach(d => { const p = []; for (let x = 0; x <= L * f; x += 2) p.push([X(x), Y(d * bump(x))]); if (p.length > 1) g.path(p, 'try faded'); });
          g.draw('rect', {x: X(C) - 11, y: oy - 11, width: 22, height: 22, rx: 3, class: 'obstacle'});
          const stop = Math.abs(A) < 2.1 ? C - 3.9 : L, x = Math.min(stop, L * u), p = [];
          for (let k = 0; k <= x; k += .5) p.push([X(k), Y(A * bump(k))]);
          if (p.length > 1) g.path(p, 'trace' + (c ? ' alt' : ''));
          const a = Math.atan2(Y(A * bump(x + .5)) - Y(A * bump(x)), 4.2) * 180 / Math.PI;
          g.car(X(x), Y(A * bump(x)), a, 7.4, c);
          g.text(14, oy + 66, name, 'start');
          if (c && x >= stop && u) { hit = true; g.text(X(C) + 24, oy + 5, 'hits the crate', 'start', 'warn'); }
          if (!c) g.text(626, oy + 66, `left ${Math.round(100 * w[m[0] > 0 ? 0 : 1])}%, right ${Math.round(100 * w[m[0] > 0 ? 1 : 0])}%`, 'end', 'faint');
        });
        return t < .3 ? 'Forty good drives. Some pass on the left, some on the right. Nobody goes through the middle.' : !hit ? 'Two networks learned from the same drives.'
          : 'The average of two good answers is a bad answer. A driver needs the odds, and then a choice.';
      }};
    },

    // A car creeps toward a round pillar: clearance read from 33 cm filled cells, and from signed distances sampled at cell centers.
    clearance() {
      const S = 36, h = .33, cx = 15.71, r = .6, keep = .3, half = .95, true_ = (x, y) => Math.hypot(x - cx, y) - r;
      const full = [];
      for (let i = 40; i < 56; i++) for (let j = -4; j < 4; j++) {
        const x = i * h, y = j * h, nx = Math.max(x, Math.min(cx, x + h)), ny = Math.max(y, Math.min(0, y + h));
        if (Math.hypot(nx - cx, ny) < r) full.push([x, y]);
      }
      const wall = Math.min(...full.map(c => c[0]));
      const field = (x, y) => {                                   // bilinear, between cell centers
        const a = x / h - .5, b = y / h - .5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, s = (p, q) => true_((p + .5) * h, (q + .5) * h);
        return (1 - u) * (1 - v) * s(i, j) + u * (1 - v) * s(i + 1, j) + (1 - u) * v * s(i, j + 1) + u * v * s(i + 1, j + 1);
      };
      const near = (f, x) => { let m = 1e9; for (let y = -half; y <= half + 1e-9; y += .05) m = Math.min(m, f(x, y)); return m; };
      const reads = [x => wall - x, x => near(field, x)], stops = reads.map(f => { let x = 6; while (f(x) > keep) x += .002; return x; });
      return {seconds: 9, render(t, g) {
        const u = Math.min(1, t / .75), x0 = 10, at = x0 + (stops[1] - x0) * (1 - (1 - u) ** 2);
        [['Filled or empty', 'alt', 52], ['Signed distance', '', 176]].forEach(([name, c, oy], k) => {
          const X = x => 10 + S * x, Y = y => oy + S * y, nose = Math.min(stops[k], at), cm = v => Math.round(100 * v);
          g.draw('rect', {x: 10, y: oy - 48, width: 620, height: 96, class: 'road'});
          if (k) [.7, .45, .2].forEach(d => g.draw('circle', {cx: X(cx), cy: oy, r: S * (r + d), class: 'cloud'}));
          else full.forEach(([x, y]) => g.draw('rect', {x: X(x) + .5, y: Y(y) + .5, width: S * h - 1, height: S * h - 1, class: 'cloud alt'}));
          g.draw('circle', {cx: X(cx), cy: oy, r: S * r, class: 'obstacle'});
          g.car(X(nose - 2.4), oy, 0, S, c);
          g.text(14, oy + 68, name, 'start');
          const says = cm(reads[k](nose)), is = cm(near(true_, nose));
          g.text(626, oy + 68, `reads ${says} cm, truly ${is} cm`, 'end', k ? 'faint' : 'warn');
        });
        return at < stops[0] ? 'Both cars creep toward a pillar. Each will stop when it reads 30 cm.'
          : t < .75 ? 'The first car has stopped. A filled cell does not say how much of it is filled.' : 'The first car stopped too early. In a tight garage, that is the difference between fitting and not.';
      }};
    },

    // Twelve remembered frames, stacked as seen and after removing the car's own motion.
    egomotion() {
      const v = 12, dt = .1, K = 12, parked = [14, 36, 58, 80, 102], lead = 24, SIM = 3.2;
      return {seconds: 11, render(t, g) {
        const now = 1.2 + SIM * t, S = 9.4, X = x => 62 + S * x, slope = z => { const n = z.length, a = (n - 1) / 2, b = z.reduce((p, q) => p + q) / n;
          return z.reduce((p, q, i) => p + (i - a) * (q - b), 0) / z.reduce((p, _, i) => p + (i - a) ** 2, 0) / -dt; };
        [['As seen', 0, 'alt', 52], ['Own motion removed', 1, '', 176]].forEach(([name, fix, c, oy]) => {
          g.draw('rect', {x: 10, y: oy - 42, width: 620, height: 84, class: 'road'});
          g.draw('path', {d: `M10 ${oy - 3}H630`, class: 'mark dashed'});
          const seen = (world, k) => world(now - k * dt) - v * (now - k * dt) - (fix ? v * k * dt : 0);
          const tracks = [...parked.map(p => [() => p, oy - 23]), [s => lead + v * s, oy + 19]];
          tracks.forEach(([world, y]) => {
            for (let k = K; k > 0; k--) { const x = X(seen(world, k)); if (x > 14 && x < 626) g.draw('circle', {cx: x, cy: y, r: 4, class: c, style: `opacity:${.85 - .055 * k}`}); }
            const x = X(seen(world, 0)); if (x > 30 && x < 606) g.car(x, y, 0, 6.6, 'ghost');
          });
          g.car(X(0), oy + 19, 0, 6.6);
          const at = w => Math.abs(slope(Array.from({length: K + 1}, (_, k) => seen(w, k)))).toFixed(0);
          g.text(14, oy + 61, name, 'start');
          g.text(626, oy + 61, `parked ${at(() => 0)} m/s, moving ${at(s => lead + v * s)} m/s`, 'end', fix ? 'faint' : 'warn');
        });
        return t < .5 ? 'The dots are the last twelve memories. The two rows disagree about who is moving.'
          : 'Without its own motion, the car believes the parked cars are driving and the moving car is parked.';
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
