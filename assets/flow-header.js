// Home page header: particles drifting along the annual-mean moisture flux
// from CESM2. Data: assets/moisture-flux.json (see tools/build_moisture_flux.py).
// Decorative: if anything here fails, the header is simply a plain title.
(() => {
  const header = document.querySelector('.flow');
  const canvas = header && header.querySelector('canvas');
  const toggle = header && header.querySelector('.flow-toggle');
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;

  const FPS = 30;
  const TRAIL = 64;           // points kept per particle, about two seconds
  const SPEED = 5;            // degrees per second where the flux is strongest
  const AREA = 750;           // one particle per this many square pixels
  const MAX_PARTICLES = 700;
  const CENTER_LAT = 12;
  const LEVELS = 8;           // opacity steps, so lines can be drawn in batches

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let field, coast, view, color, coastColor;
  let particles = [];
  let paused = still.matches;
  let visible = true;
  let frame = 0;
  let last = 0;

  // ---------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------
  function unpack(text) {
    const raw = atob(text);
    const a = new Int8Array(raw.length);
    for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
    return a;
  }

  // Flux at a point, bilinear. Writes to `flux` (largest component is 1).
  const flux = { u: 0, v: 0 };
  function sample(lon, lat) {
    const { nlat, nlon, u, v } = field;
    const y = Math.min(Math.max((lat - field.lat0) / field.dlat, 0), nlat - 1.001);
    const x = ((((lon - field.lon0) / field.dlon) % nlon) + nlon) % nlon;
    const j = Math.floor(y);
    const i = Math.floor(x) % nlon;
    const i2 = (i + 1) % nlon;
    const fy = y - j;
    const fx = x - Math.floor(x);
    const a = j * nlon;
    const b = a + nlon;
    const mix = (f) => ((f[a + i] * (1 - fx) + f[a + i2] * fx) * (1 - fy) + (f[b + i] * (1 - fx) + f[b + i2] * fx) * fy) / 127;
    flux.u = mix(u);
    flux.v = mix(v);
  }

  // ---------------------------------------------------------------
  // View: an equirectangular map that covers the header
  // ---------------------------------------------------------------
  function resize() {
    const w = header.clientWidth;
    const h = header.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.max(w / 360, h / 95); // pixels per degree
    const lonSpan = w / scale;
    // A wide header shows the whole globe, split in the Pacific. A narrow one
    // shows the Americas and the Atlantic.
    const centerLon = lonSpan > 300 ? 10 : -65;
    view = { w, h, scale, lonSpan, latSpan: h / scale, west: centerLon - lonSpan / 2, north: CENTER_LAT + h / scale / 2 };
    const n = Math.min(MAX_PARTICLES, Math.round((w * h) / AREA));
    particles = Array.from({ length: n }, () => spawn({}));
    // Start with trails already formed, so nothing pops in.
    for (let k = 0; k < TRAIL * 1.5; k++) step(1 / FPS);
    draw();
  }

  function spawn(p) {
    p.lon = view.west + Math.random() * view.lonSpan;
    p.lat = view.north - Math.random() * view.latSpan;
    p.life = 5 + Math.random() * 5; // seconds
    p.age = p.trail ? 0 : Math.random() * p.life;
    p.strength = 0;
    p.trail = [];
    return p;
  }

  function step(dt) {
    particles.forEach((p) => {
      p.age += dt;
      if (p.age > p.life || Math.abs(p.lat) > 78) spawn(p);
      sample(p.lon, p.lat);
      const size = Math.hypot(flux.u, flux.v) || 1e-6;
      // Square root, so weak transport still moves visibly.
      const move = (SPEED * dt * Math.sqrt(size)) / size;
      p.lon += (flux.u * move) / Math.cos((p.lat * Math.PI) / 180);
      p.lat += flux.v * move;
      p.strength = Math.min(1, size * 1.6);
      p.trail.push(p.lon, p.lat);
      if (p.trail.length > TRAIL * 2) p.trail.splice(0, 2);
    });
  }

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  function readColors() {
    const css = getComputedStyle(header);
    color = css.getPropertyValue('--flow-line').trim();
    coastColor = css.getPropertyValue('--flow-coast').trim();
  }

  function drawCoast() {
    ctx.beginPath();
    coast.forEach((c) => {
      // Place each line by its middle, on whichever side of the split it belongs.
      [-360, 0, 360].forEach((shift) => {
        for (let k = 0; k < c.length; k += 2) {
          const x = (c[k] + shift - view.west) * view.scale;
          const y = (view.north - c[k + 1]) * view.scale;
          if (k) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
      });
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = coastColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, view.w, view.h);
    drawCoast();
    // Each trail is drawn in four parts, fading toward its tail.
    const batches = Array.from({ length: LEVELS + 1 }, () => new Path2D());
    particles.forEach((p) => {
      const t = p.trail;
      const n = t.length / 2;
      if (n < 2) return;
      const fade = Math.min(1, p.age / 0.8, (p.life - p.age) / 0.8);
      // Wrap by the head, and place the rest of the trail relative to it.
      const head = p.lon;
      const offset = ((((head - view.west) % 360) + 360) % 360) - head;
      for (let part = 0; part < 4; part++) {
        const level = Math.round(LEVELS * fade * (0.4 + 0.6 * p.strength) * ((part + 1) / 4));
        if (level < 1) continue;
        const from = Math.floor(((n - 1) * part) / 4);
        const to = Math.floor(((n - 1) * (part + 1)) / 4);
        const path = batches[level];
        path.moveTo((t[from * 2] + offset) * view.scale, (view.north - t[from * 2 + 1]) * view.scale);
        for (let k = from + 1; k <= to; k++) {
          path.lineTo((t[k * 2] + offset) * view.scale, (view.north - t[k * 2 + 1]) * view.scale);
        }
      }
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    for (let level = 1; level <= LEVELS; level++) {
      ctx.globalAlpha = level / LEVELS;
      ctx.stroke(batches[level]);
    }
  }

  // ---------------------------------------------------------------
  // Running: stops when paused, scrolled away or in a background tab
  // ---------------------------------------------------------------
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = (now - last) / 1000;
    if (dt < 0.9 / FPS) return;
    last = now;
    step(Math.min(dt, 2 / FPS));
    draw();
  }

  function update() {
    const run = !paused && visible && !document.hidden;
    if (run && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    toggle.textContent = paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' the background animation');
  }

  fetch('/assets/moisture-flux.json')
    .then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then((data) => {
      field = { ...data, u: unpack(data.u), v: unpack(data.v) };
      coast = data.coast;
      readColors();
      resize();
      header.classList.add('is-ready');

      new ResizeObserver(() => {
        if (header.clientWidth !== view.w || header.clientHeight !== view.h) resize();
      }).observe(header);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(header);
      new MutationObserver(() => { readColors(); draw(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });
      document.addEventListener('visibilitychange', update);
      still.addEventListener('change', () => { paused = still.matches; update(); });
      toggle.addEventListener('click', () => { paused = !paused; update(); });
      update();
    })
    .catch(() => { /* keep the plain header */ });
})();
