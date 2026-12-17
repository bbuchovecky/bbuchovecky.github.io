// Interactive figures for the terminal page. Plain SVG, no libraries.
// Colors come from CSS classes in terminal.css, so they follow the theme.
//
// Both figures are illustrative calculations (textbook equations / a toy
// model), and say so on the figure itself.
window.Figures = (() => {
  const NS = 'http://www.w3.org/2000/svg';

  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function niceTicks(min, max, count) {
    const step0 = (max - min) / count;
    const mag = 10 ** Math.floor(Math.log10(step0));
    const r = step0 / mag;
    const step = (r >= 7.5 ? 10 : r >= 3.5 ? 5 : r >= 1.5 ? 2 : 1) * mag;
    const ticks = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) ticks.push(+v.toFixed(10));
    return ticks;
  }
  const niceMax = (v) => {
    const t = niceTicks(0, v, 5);
    const step = t[1] - t[0];
    return Math.ceil(v / step) * step;
  };

  // ---------------------------------------------------------------
  // Shared pieces: card, sliders, axes, hover layer, table view
  // ---------------------------------------------------------------
  function card(title, blurb) {
    const fig = h('figure', 'fig');
    fig.append(h('div', 'fig-title', title));
    if (blurb) fig.append(h('p', 'fig-blurb', blurb));
    return fig;
  }

  function slider(parent, { label, min, max, step, value, format, onInput }) {
    const wrap = h('label', 'fig-ctl');
    const top = h('span', 'fig-ctl-top');
    const val = h('output', 'fig-ctl-val', format(value));
    top.append(h('span', 'fig-ctl-name', label), val);
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = min;
    inp.max = max;
    inp.step = step;
    inp.value = value;
    inp.addEventListener('input', () => {
      val.textContent = format(+inp.value);
      onInput(+inp.value);
    });
    wrap.append(top, inp);
    parent.append(wrap);
    return inp;
  }

  // Draws gridlines, tick labels, baseline and axis titles.
  // Returns scales and geometry.
  function axes(svg, W, H, { x0, x1, y0, y1, xLabel, yLabel, xFmt, yFmt }) {
    const m = { top: 26, right: 18, bottom: 40, left: 46 };
    const x = (v) => m.left + ((v - x0) / (x1 - x0)) * (W - m.left - m.right);
    const y = (v) => H - m.bottom - ((v - y0) / (y1 - y0)) * (H - m.top - m.bottom);
    const grid = s('g', { class: 'viz-grid' }, svg);
    const ax = s('g', { class: 'viz-axis' }, svg);
    niceTicks(y0, y1, 4).forEach((t) => {
      if (t > y0) s('line', { x1: m.left, x2: W - m.right, y1: y(t), y2: y(t) }, grid);
      s('text', { x: m.left - 8, y: y(t), 'text-anchor': 'end', 'dominant-baseline': 'middle' }, ax).textContent = yFmt(t);
    });
    niceTicks(x0, x1, Math.max(3, Math.floor((W - m.left - m.right) / 90))).forEach((t) => {
      s('text', { x: x(t), y: H - m.bottom + 18, 'text-anchor': 'middle' }, ax).textContent = xFmt(t);
    });
    s('line', { class: 'viz-baseline', x1: m.left, x2: W - m.right, y1: y(y0), y2: y(y0) }, svg);
    s('text', { class: 'viz-label', x: (m.left + W - m.right) / 2, y: H - 6, 'text-anchor': 'middle' }, svg).textContent = xLabel;
    s('text', { class: 'viz-label', x: 4, y: 14 }, svg).textContent = yLabel;
    return { x, y, m, W, H };
  }

  // Crosshair + tooltip. snap(px) -> { px, py, rows: [[value, label], ...] } | null
  function hoverLayer(host, svg, g, snap) {
    const layer = s('g', { style: 'display:none' }, svg);
    const vline = s('line', { class: 'viz-cross', y1: g.m.top, y2: g.H - g.m.bottom }, layer);
    const dot = s('circle', { class: 'viz-dot', r: 4.5 }, layer);
    const hit = s('rect', {
      class: 'viz-hit', x: g.m.left, y: g.m.top,
      width: g.W - g.m.left - g.m.right, height: g.H - g.m.top - g.m.bottom,
    }, svg);
    const tip = h('div', 'viz-tip');
    tip.style.display = 'none';
    host.append(tip);

    function move(e) {
      const rect = svg.getBoundingClientRect();
      const scale = g.W / rect.width;
      const px = (e.clientX - rect.left) * scale;
      const r = snap(px);
      if (!r) return hide();
      layer.style.display = '';
      vline.setAttribute('x1', r.px);
      vline.setAttribute('x2', r.px);
      dot.setAttribute('cx', r.px);
      dot.setAttribute('cy', r.py);
      tip.textContent = '';
      r.rows.forEach(([value, label], i) => {
        const row = h('div');
        row.append(h(i === 0 ? 'strong' : 'span', null, value), ' ', h('span', 'tip-label', label));
        tip.append(row);
      });
      tip.style.display = '';
      const cssX = r.px / scale;
      const cssY = r.py / scale;
      const left = cssX + 12 + tip.offsetWidth > rect.width ? cssX - 12 - tip.offsetWidth : cssX + 12;
      tip.style.left = left + 'px';
      tip.style.top = Math.max(0, cssY - tip.offsetHeight - 10) + 'px';
    }
    function hide() {
      layer.style.display = 'none';
      tip.style.display = 'none';
    }
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', hide);
  }

  function tableView(parent, headers, rows) {
    const det = h('details');
    det.append(h('summary', null, 'Show values as a table'));
    const t = h('table');
    const tr = h('tr');
    headers.forEach((c) => tr.append(h('th', null, c)));
    t.append(tr);
    rows.forEach((r) => {
      const row = h('tr');
      r.forEach((c) => row.append(h('td', null, c)));
      t.append(row);
    });
    det.append(t);
    parent.append(det);
    return det;
  }

  // Re-render on width changes.
  function responsive(host, draw) {
    let last = 0;
    const ro = new ResizeObserver(() => {
      const w = Math.round(host.clientWidth);
      if (w && w !== last) {
        last = w;
        draw();
      }
    });
    ro.observe(host);
  }

  function makeSvg(host, W, H, label) {
    host.querySelectorAll('svg, .viz-tip').forEach((n) => n.remove());
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'viz', role: 'img', 'aria-label': label });
    host.prepend(svg);
    return svg;
  }

  // ---------------------------------------------------------------
  // Figure 1: Penman–Monteith ET vs surface (stomatal) resistance
  // ---------------------------------------------------------------
  function penmanMonteith(Tc, vpd, Rn, rs, ra = 50) {
    const es = 0.6108 * Math.exp((17.27 * Tc) / (Tc + 237.3)); // kPa
    const delta = (4098 * es) / (Tc + 237.3) ** 2; // kPa K-1
    const gamma = 0.0665; // kPa K-1
    const rho = 1.2; // kg m-3
    const cp = 1013; // J kg-1 K-1
    const lambdaE = (delta * Rn + (rho * cp * vpd) / ra) / (delta + gamma * (1 + rs / ra)); // W m-2
    return (lambdaE / 2.45e6) * 86400; // mm day-1
  }

  function et() {
    const p = { T: 20, vpd: 1.0, Rn: 150, rs: 70, f: 1.4 };
    const fig = card(
      'figures/et.fig: what happens when leaves close their pores',
      'Plants lose water through stomata, tiny pores on their leaves. With more CO₂ in the air they can keep those pores partly closed, which raises the surface resistance to water vapor and cuts evapotranspiration (ET). Drag the sliders.'
    );
    const controls = h('div', 'fig-controls');
    fig.append(controls);
    const readout = h('div', 'fig-readout');
    fig.append(readout);
    const plotHost = h('div', 'fig-plot');
    fig.append(plotHost);
    fig.append(h('p', 'fig-caption',
      'Illustrative calculation, not model output: Penman–Monteith “big-leaf” equation with aerodynamic resistance 50 s/m and no ground heat flux. ' +
      'This plant physiological response to CO₂ runs through my senior thesis and my current work on how ET shapes climate.'));
    let table = null;

    const fmt1 = (v) => v.toFixed(1);
    slider(controls, { label: 'Air temperature', min: 0, max: 40, step: 1, value: p.T, format: (v) => v + ' °C', onInput: (v) => { p.T = v; draw(); } });
    slider(controls, { label: 'Vapor pressure deficit', min: 0.2, max: 4, step: 0.1, value: p.vpd, format: (v) => fmt1(v) + ' kPa', onInput: (v) => { p.vpd = v; draw(); } });
    slider(controls, { label: 'Net radiation', min: 50, max: 400, step: 10, value: p.Rn, format: (v) => v + ' W/m²', onInput: (v) => { p.Rn = v; draw(); } });
    slider(controls, { label: 'Resistance today', min: 30, max: 250, step: 5, value: p.rs, format: (v) => v + ' s/m', onInput: (v) => { p.rs = v; draw(); } });
    slider(controls, { label: 'Closure with more CO₂', min: 1, max: 2, step: 0.05, value: p.f, format: (v) => '×' + v.toFixed(2), onInput: (v) => { p.f = v; draw(); } });

    const X1 = 500;
    function draw() {
      const etNow = penmanMonteith(p.T, p.vpd, p.Rn, p.rs);
      const rs2 = p.rs * p.f;
      const etCO2 = penmanMonteith(p.T, p.vpd, p.Rn, rs2);
      const pct = ((etCO2 - etNow) / etNow) * 100;

      readout.textContent = '';
      readout.append(
        'ET today ', h('strong', null, etNow.toFixed(2) + ' mm/day'),
        ' → with partly closed stomata ', h('strong', null, etCO2.toFixed(2) + ' mm/day'),
        ' (' + (pct <= 0 ? '−' : '+') + Math.abs(pct).toFixed(0) + '%)'
      );

      const W = Math.max(280, Math.round(plotHost.clientWidth));
      const H = Math.round(Math.max(220, Math.min(340, W * 0.48)));
      const svg = makeSvg(plotHost, W, H, `Evapotranspiration versus surface resistance. ET is ${etNow.toFixed(2)} mm/day today and ${etCO2.toFixed(2)} mm/day with partly closed stomata.`);
      const yMax = niceMax(penmanMonteith(p.T, p.vpd, p.Rn, 0) * 1.05);
      const g = axes(svg, W, H, {
        x0: 0, x1: X1, y0: 0, y1: yMax,
        xLabel: 'Surface resistance r_s (s/m) → more closed stomata',
        yLabel: 'ET (mm/day)',
        xFmt: (v) => String(v), yFmt: (v) => String(+v.toFixed(1)),
      });

      const pts = [];
      for (let r = 0; r <= X1; r += 5) pts.push([r, penmanMonteith(p.T, p.vpd, p.Rn, r)]);
      s('path', { class: 'viz-curve', d: 'M' + pts.map(([r, e]) => g.x(r).toFixed(1) + ',' + g.y(e).toFixed(1)).join('L') }, svg);

      // Markers: today (filled) and higher-CO2 (hollow), with direct labels.
      const ax = g.x(p.rs), ay = g.y(etNow);
      const bx = g.x(Math.min(rs2, X1)), by = g.y(etCO2);
      s('circle', { class: 'viz-dot', cx: ax, cy: ay, r: 5 }, svg);
      s('circle', { class: 'viz-dot-hollow', cx: bx, cy: by, r: 5 }, svg);
      s('text', { class: 'viz-note', x: ax + 8, y: ay - 10 }, svg).textContent = 'today';
      const close = Math.abs(bx - ax) < 80;
      s('text', { class: 'viz-note', x: bx + 8, y: close ? by + 20 : by - 10 }, svg).textContent = 'higher CO₂';

      hoverLayer(plotHost, svg, g, (px) => {
        const r = Math.round(((px - g.m.left) / (W - g.m.left - g.m.right)) * X1 / 5) * 5;
        if (r < 0 || r > X1) return null;
        const e = penmanMonteith(p.T, p.vpd, p.Rn, r);
        return { px: g.x(r), py: g.y(e), rows: [[e.toFixed(2) + ' mm/day', 'ET'], [r + ' s/m', 'surface resistance']] };
      });

      const rows = [];
      for (let r = 0; r <= X1; r += 50) rows.push([r, penmanMonteith(p.T, p.vpd, p.Rn, r).toFixed(2)]);
      const wasOpen = table && table.open;
      if (table) table.remove();
      table = tableView(fig, ['r_s (s/m)', 'ET (mm/day)'], rows);
      table.open = !!wasOpen;
    }

    responsive(plotHost, draw);
    return fig;
  }

  // ---------------------------------------------------------------
  // Figure 2: Lorenz-63 ensemble (why we run large ensembles)
  // ---------------------------------------------------------------
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SIG = 10, RHO = 28, BETA = 8 / 3, DT = 0.01;
  function deriv(st) {
    return [SIG * (st[1] - st[0]), st[0] * (RHO - st[2]) - st[1], st[0] * st[1] - BETA * st[2]];
  }
  function rk4(st) {
    const k1 = deriv(st);
    const k2 = deriv(st.map((v, i) => v + 0.5 * DT * k1[i]));
    const k3 = deriv(st.map((v, i) => v + 0.5 * DT * k2[i]));
    const k4 = deriv(st.map((v, i) => v + DT * k3[i]));
    return st.map((v, i) => v + (DT / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }
  // Spin up onto the attractor once.
  const START = (() => { let st = [1, 1, 1]; for (let i = 0; i < 1500; i++) st = rk4(st); return st; })();

  const T_END = 30, EVERY = 5;
  function runEnsemble(n, amp, seed) {
    const rng = mulberry32(seed);
    const steps = Math.round(T_END / DT);
    const members = [];
    for (let m = 0; m < n; m++) {
      let st = [START[0] + amp * (2 * rng() - 1), START[1], START[2]];
      const xs = [st[0]];
      for (let k = 1; k <= steps; k++) {
        st = rk4(st);
        if (k % EVERY === 0) xs.push(st[0]);
      }
      members.push(xs);
    }
    const len = members[0].length;
    const t = Array.from({ length: len }, (_, i) => i * EVERY * DT);
    const mean = [], sd = [];
    for (let i = 0; i < len; i++) {
      let sum = 0; members.forEach((xs) => { sum += xs[i]; });
      const mu = sum / n;
      let v = 0; members.forEach((xs) => { v += (xs[i] - mu) ** 2; });
      mean.push(mu);
      sd.push(Math.sqrt(v / n));
    }
    const iDiv = sd.findIndex((v) => v > 2);
    return { t, members, mean, sd, tDiv: iDiv >= 0 ? t[iDiv] : null };
  }

  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const pow10 = (e) => '10' + String(e).split('').map((c) => SUP[c]).join('');

  function ensemble() {
    const p = { n: 20, exp: -6, seed: 7 };
    const fig = card(
      'figures/ensemble.fig: same model, tiny nudges, different weather',
      'Every thin line starts from the same state, nudged by a tiny random amount. Chaos amplifies the nudges until the runs disagree completely. That spread is internal variability: it is why climate scientists run large ensembles to separate a forced signal from noise, and it is the question behind my phytoplankton predictability paper: how long until small differences swamp a forecast?'
    );
    const controls = h('div', 'fig-controls');
    fig.append(controls);
    slider(controls, { label: 'Ensemble members', min: 5, max: 40, step: 1, value: p.n, format: (v) => String(v), onInput: (v) => { p.n = v; recompute(); } });
    slider(controls, { label: 'Size of initial nudge', min: -10, max: -1, step: 1, value: p.exp, format: pow10, onInput: (v) => { p.exp = v; recompute(); } });
    const btnWrap = h('div', 'fig-ctl');
    btnWrap.append(h('span', 'fig-ctl-name', 'New random nudges'));
    const btn = h('button', 'fig-btn', 'Rerun ensemble');
    btn.type = 'button';
    btn.addEventListener('click', () => { p.seed = (p.seed * 48271 + 11) % 2147483647; recompute(); });
    btnWrap.append(btn);
    controls.append(btnWrap);

    const readout = h('div', 'fig-readout');
    fig.append(readout);
    const legend = h('div', 'fig-legend');
    const l1 = h('span'); l1.append(h('i', 'swatch swatch-member'), 'individual members');
    const l2 = h('span'); l2.append(h('i', 'swatch'), 'ensemble mean');
    legend.append(l1, l2);
    fig.append(legend);
    const plotHost = h('div', 'fig-plot');
    fig.append(plotHost);
    fig.append(h('p', 'fig-caption',
      'Toy model, not CESM output: the Lorenz (1963) convection equations (σ = 10, ρ = 28, β = 8/3), x variable shown, integrated with RK4. ' +
      '“Members diverge” marks where the ensemble spread first exceeds 2.'));
    let table = null;
    let data = null;

    function recompute() {
      data = runEnsemble(p.n, 10 ** p.exp, p.seed);
      draw();
    }

    function draw() {
      if (!data) data = runEnsemble(p.n, 10 ** p.exp, p.seed);
      readout.textContent = '';
      if (data.tDiv != null) {
        readout.append('Members diverge after ', h('strong', null, 't ≈ ' + data.tDiv.toFixed(1)), ' with a nudge of ' + pow10(p.exp) + '. Make the nudge 10× smaller and you buy only a little more time.');
      } else {
        readout.append('Members stay together for the whole run with a nudge of ' + pow10(p.exp) + '.');
      }

      const W = Math.max(280, Math.round(plotHost.clientWidth));
      const H = Math.round(Math.max(220, Math.min(340, W * 0.48)));
      const svg = makeSvg(plotHost, W, H, `Lorenz ensemble of ${p.n} members. ${data.tDiv != null ? 'Members diverge after time ' + data.tDiv.toFixed(1) + '.' : ''}`);
      const g = axes(svg, W, H, {
        x0: 0, x1: T_END, y0: -20, y1: 20,
        xLabel: 'Model time', yLabel: 'x (convection strength)',
        xFmt: (v) => String(v), yFmt: (v) => String(v),
      });
      const path = (ys) => 'M' + ys.map((v, i) => g.x(data.t[i]).toFixed(1) + ',' + g.y(v).toFixed(1)).join('L');
      const mg = s('g', {}, svg);
      data.members.forEach((xs) => s('path', { class: 'viz-member', d: path(xs) }, mg));
      s('path', { class: 'viz-mean', d: path(data.mean) }, svg);

      if (data.tDiv != null) {
        const xd = g.x(data.tDiv);
        s('line', { class: 'viz-mark', x1: xd, x2: xd, y1: g.m.top, y2: H - g.m.bottom }, svg);
        const right = xd < W - 140;
        s('text', { class: 'viz-note', x: right ? xd + 6 : xd - 6, y: g.m.top + 12, 'text-anchor': right ? 'start' : 'end' }, svg).textContent = 'members diverge';
      }

      hoverLayer(plotHost, svg, g, (px) => {
        const tv = ((px - g.m.left) / (W - g.m.left - g.m.right)) * T_END;
        const i = Math.round(tv / (EVERY * DT));
        if (i < 0 || i >= data.t.length) return null;
        return {
          px: g.x(data.t[i]), py: g.y(data.mean[i]),
          rows: [[data.mean[i].toFixed(2), 'ensemble mean'], [data.sd[i].toFixed(2), 'spread (std. dev.)'], [data.t[i].toFixed(1), 'time']],
        };
      });

      const rows = [];
      for (let tt = 0; tt <= T_END; tt += 3) {
        const i = Math.round(tt / (EVERY * DT));
        rows.push([tt, data.mean[i].toFixed(2), data.sd[i].toFixed(2)]);
      }
      const wasOpen = table && table.open;
      if (table) table.remove();
      table = tableView(fig, ['time', 'ensemble mean', 'spread'], rows);
      table.open = !!wasOpen;
    }

    responsive(plotHost, draw);
    return fig;
  }

  return { et, ensemble };
})();
