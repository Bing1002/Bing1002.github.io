// Small, deterministic camera and inertial experiments. Coordinates are in SVG units.
(() => {
  const lab = document.querySelector('[data-lab]');
  if (!lab) return;
  const plot = lab.querySelector('svg');
  const inputs = [...lab.querySelectorAll('input')];
  const outputs = lab.querySelectorAll('output');

  function draw(tag, attrs, text) {
    const node = document.createElementNS(plot.namespaceURI, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    plot.appendChild(node);
  }
  const line = (x1, y1, x2, y2, style = '') =>
    draw('line', {x1, y1, x2, y2, class: style});
  const dot = (cx, cy, r = 5, style = '') =>
    draw('circle', {cx, cy, r, class: style});
  const label = (x, y, text, anchor = 'middle') =>
    draw('text', {x, y, 'text-anchor': anchor}, text);

  const experiments = {
    sfm(baseline, depth) {
      if (baseline === 0) {
        line(240, 156, 240, 20, 'dashed');
        dot(240, 156, 6);
        dot(240, 156 - 2.5 * depth);
        label(240, 180, 'A and B coincide');
        label(220, 79, 'One ray', 'end');
        label(260, 108, 'Any depth', 'start');
        return ['0.0 px', 'Unobservable'];
      }
      const disparity = 1000 * baseline / depth;
      const biasedDepth = 1000 * baseline / (disparity + 1);
      const right = 96 + 144 * baseline;
      const y = 156 - 2.5 * depth;
      line(96, 156, right, 156, 'axis');
      line(96, 156, 96, y);
      line(right, 156, 96, y);
      line(right, 156, 96, 156 - 2.5 * biasedDepth, 'alt dashed');
      dot(96, y);
      label(108, y - 9, 'Scene point', 'start');
      for (const x of [96, right]) dot(x, 156, 6);
      label(84, 180, 'A');
      label(right + 12, 180, 'B');
      label(451, 24, 'Depth ↑', 'end');
      return [disparity.toFixed(1) + ' px', (depth - biasedDepth).toFixed(3) + ' m'];
    },
    vio(a, bias) {
      [0, a].forEach((acceleration, row) => {
        const y = 63 + 91 * row;
        label(24, y - 30, row ? 'With acceleration' : 'Constant speed', 'start');
        line(24, y, 456, y, 'axis');
        for (let t = 0; t <= 2; t++) {
          const distance = 9 * t + 0.5 * acceleration * t * t;
          const x = 28 + 17 * distance;
          dot(x, y, 6, row ? '' : 'alt');
          label(x, y + 24, distance.toFixed(1) + ' m');
        }
      });
      return [(a / 2).toFixed(2) + ' units/s²',
        a === 0 ? 'Unobservable' : (2 * (a + bias) / a).toFixed(2) + ' m/unit'];
    },
    vggt(depth, baseline) {
      const offset = -1000 * baseline / depth;
      const x = value => 430 + value * 0.57;
      const measured = x(-200), predicted = x(offset);
      line(24, 102, 456, 102, 'axis');
      for (let i = -600; i <= 0; i += 100) {
        line(x(i), 96, x(i), 108, 'axis');
        label(x(i), 134, String(i));
      }
      line(measured, 49, measured, 90, 'dashed');
      label(measured, 35, 'Observed corner');
      line(predicted, 82, measured, 82, 'alt');
      line(predicted, 82, predicted, 102, 'alt');
      dot(measured, 102, 11, 'ring');
      dot(predicted, 102, 6, 'alt');
      label(240, 174, 'Horizontal offset (px)');
      return [offset.toFixed(1) + ' px', Math.abs(offset + 200).toFixed(1) + ' px'];
    }
  };

  function update() {
    plot.replaceChildren();
    const values = inputs.map(input => {
      const value = input.value + ' ' + input.dataset.unit;
      input.previousElementSibling.textContent = value;
      input.setAttribute('aria-valuetext', value);
      return input.valueAsNumber;
    });
    experiments[lab.dataset.lab](...values).forEach((value, i) => {
      outputs[i].textContent = value;
    });
  }
  lab.addEventListener('input', update);
  lab.querySelector('button').addEventListener('click', () => {
    inputs.forEach(input => { input.value = input.defaultValue; });
    update();
  });
  update();
  lab.hidden = false;
})();
