/* Shared app object plus canvas drawing helpers. */
(function (root) {
  'use strict';

  const App = {
    state: { C: null, G: null, n: 0, k: 1 },
    subs: [],
    on(fn) { this.subs.push(fn); },
    emit() { this.subs.forEach((fn) => fn()); },
    fmt(P) { return P === null ? 'O' : `(${P[0]}, ${P[1]})`; },
    sup(n) { return String(n).replace(/[0-9-]/g, (c) => '\u2070\u00B9\u00B2\u00B3\u2074\u2075\u2076\u2077\u2078\u2079\u207B'['0123456789-'.indexOf(c)]); },
    sci(x) { // 12345678 -> "1.23 x 10^7"
      if (!isFinite(x)) return '\u221E';
      if (x < 1e5) return Math.round(x).toLocaleString('en-AU');
      const e = Math.floor(Math.log10(x)); const m = x / 10 ** e;
      return `${m.toFixed(2)} \u00D7 10${App.sup(e)}`;
    },
    eachResize(fn) {
      let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fn, 80); });
    }
  };

  const COL = {
    g: '#ffb020', k: '#ff5fa8', q: '#27d3f5', r: '#46e08a',
    a: '#c4a7ff', b: '#ffffff', grid: '#26335c', axis: '#4a5a94', dim: '#a5b0d6', pt: '#7f93ff', bg: '#0e1530',
    good: '#46e08a', bad: '#ff6b6b'
  };

  function setup(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width));
    const h = Math.max(120, Math.round(rect.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function dot(ctx, x, y, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  /* Finite-field grid. opts.overlays: [{pt,color,label,ring,r,hollow}], opts.trail: [pts], opts.modLine: {lambda,x,y} */
  function drawGrid(canvas, C, opts) {
    opts = opts || {};
    const { ctx, w, h } = setup(canvas);
    const p = C.p, small = p <= 64;
    const m = small ? 26 : 22;
    const size = Math.min(w, h) - 2 * m, cell = size / p;
    const px = (x) => m + (x + 0.5) * cell, py = (y) => h - m - (y + 0.5) * cell;
    ctx.font = '11px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (small) {
      ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= p; i++) {
        const v = m + i * cell;
        ctx.moveTo(v, m); ctx.lineTo(v, m + size); ctx.moveTo(m, h - m - i * cell); ctx.lineTo(m + size, h - m - i * cell);
      }
      ctx.stroke();
    } else {
      ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.strokeRect(m, m, size, size);
    }
    const tick = p <= 20 ? 1 : p <= 64 ? 8 : Math.max(1, Math.round(p / 5 / 10) * 10);
    ctx.fillStyle = COL.dim;
    for (let i = 0; i < p; i += tick) { ctx.fillText(i, px(i), h - m + 12); ctx.fillText(i, m - 12, py(i)); }
    ctx.fillText('x', m + size / 2, h - 5); ctx.fillText('y', 7, m + size / 2);

    const pr = Math.max(1.1, Math.min(4.5, cell * 0.28));
    ctx.fillStyle = COL.pt;
    for (const [x, y] of C.points) { ctx.beginPath(); ctx.arc(px(x), py(y), pr, 0, 7); ctx.fill(); }

    if (opts.modLine) {
      const { lambda, x: x1, y: y1, vertical } = opts.modLine;
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      const pts = vertical ? [...Array(p).keys()].map((y) => [x1, y])
        : [...Array(p).keys()].map((x) => [x, EC.mod(lambda * (x - x1) + y1, p)]);
      for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(px(x), py(y), Math.max(1.5, pr * 0.8), 0, 7); ctx.fill(); }
    }
    if (opts.trail) for (const P of opts.trail) if (P) dot(ctx, px(P[0]), py(P[1]), pr + 1.5, 'rgba(70,224,138,.35)');
    for (const o of opts.overlays || []) {
      if (!o.pt) continue;
      const x = px(o.pt[0]), y = py(o.pt[1]), r = o.r || Math.max(4, pr + 2);
      if (o.hollow) dot(ctx, x, y, r, null, o.color); else dot(ctx, x, y, r, o.color, o.ring ? '#fff' : null);
      if (o.label) {
        ctx.fillStyle = o.color; ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = x > w - 60 ? 'right' : 'left';
        ctx.fillText(o.label, x + (x > w - 60 ? -r - 3 : r + 3), y - r - 2);
        ctx.textAlign = 'center';
      }
    }
    if (opts.infinityNote) { ctx.fillStyle = COL.dim; ctx.textAlign = 'right'; ctx.fillText(opts.infinityNote, w - 6, 10); }
    canvas._grid = { px, py, cell, m, size, p };
    canvas._hit = (cx, cy) => {
      const r = canvas.getBoundingClientRect();
      const x = cx - r.left, y = cy - r.top;
      let best = null, bd = Math.max(10, cell * 0.8) ** 2;
      for (const P of C.points) {
        const d = (px(P[0]) - x) ** 2 + (py(P[1]) - y) ** 2;
        if (d < bd) { bd = d; best = P; }
      }
      return best;
    };
  }

  /* ---------- Real-number curve ---------- */
  function realView(a, b) {
    const f = (x) => x * x * x + a * x + b;
    let xl = -10;
    for (let x = -12; x < 12; x += 0.002) if (f(x) >= 0) { xl = x; break; }
    const x0 = xl - 0.6;
    return { f, x0, x1: x0 + 9, y0: -7, y1: 7 };
  }
  function realMap(w, h, v) {
    const m = 6;
    return {
      sx: (x) => m + (x - v.x0) / (v.x1 - v.x0) * (w - 2 * m),
      sy: (y) => h - m - (y - v.y0) / (v.y1 - v.y0) * (h - 2 * m),
      ix: (px) => v.x0 + (px - m) / (w - 2 * m) * (v.x1 - v.x0),
      iy: (py) => v.y0 + (h - m - py) / (h - 2 * m) * (v.y1 - v.y0)
    };
  }
  function drawReal(canvas, a, b, extra) {
    const { ctx, w, h } = setup(canvas);
    const v = realView(a, b), M = realMap(w, h, v);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = Math.ceil(v.x0); x <= v.x1; x++) { ctx.moveTo(M.sx(x), 0); ctx.lineTo(M.sx(x), h); }
    for (let y = v.y0; y <= v.y1; y++) { ctx.moveTo(0, M.sy(y)); ctx.lineTo(w, M.sy(y)); }
    ctx.stroke();
    ctx.strokeStyle = COL.axis; ctx.beginPath();
    ctx.moveTo(M.sx(0), 0); ctx.lineTo(M.sx(0), h); ctx.moveTo(0, M.sy(0)); ctx.lineTo(w, M.sy(0)); ctx.stroke();
    // curve (upper and lower branches), split on gaps
    ctx.strokeStyle = COL.pt; ctx.lineWidth = 2.2;
    for (const sgn of [1, -1]) {
      ctx.beginPath(); let pen = false;
      for (let i = 0; i <= 600; i++) {
        const x = v.x0 + (v.x1 - v.x0) * i / 600, fx = v.f(x);
        if (fx < 0) { pen = false; continue; }
        const X = M.sx(x), Y = M.sy(sgn * Math.sqrt(fx));
        if (!pen) { ctx.moveTo(X, Y); pen = true; } else ctx.lineTo(X, Y);
      }
      ctx.stroke();
    }
    if (extra) extra(ctx, M, v, w, h);
    canvas._real = { M, v };
  }

  root.App = App;
  root.Draw = { COL, setup, dot, drawGrid, drawReal, realView, realMap };
})(window);
