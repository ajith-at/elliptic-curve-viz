/* Sections 1 and 2: curve set-up, 256-bit scale panel, and point addition. */
(function () {
  'use strict';
  const { COL, drawGrid, drawReal, dot } = Draw;
  const $ = (id) => document.getElementById(id);
  const S = App.state;
  const eq = (P, Q) => (P === null || Q === null) ? P === Q : P[0] === Q[0] && P[1] === Q[1];

  const PRESETS = [
    [2, 3, 97, 'y² = x³ + 2x + 3 over GF(97)'],
    [2, 2, 17, 'y² = x³ + 2x + 2 over GF(17) (textbook, tiny)'],
    [1, 1, 23, 'y² = x³ + x + 1 over GF(23)'],
    [-1, 1, 101, 'y² = x³ − x + 1 over GF(101)'],
    [0, 7, 67, 'y² = x³ + 7 over GF(67) (secp256k1 shape)'],
    [3, 8, 127, 'y² = x³ + 3x + 8 over GF(127)'],
    [1, 6, 503, 'y² = x³ + x + 6 over GF(503) (larger)']
  ];
  const lift = (v, p) => { v = EC.mod(v, p); return v > p / 2 ? v - p : v; };

  function pickG(C, random) {
    const cand = random ? C.points.slice().sort(() => Math.random() - 0.5).slice(0, 40) : C.points.slice(0, 60);
    let best = null, bn = 0;
    const orders = cand.map((P) => [P, C.orderOf(P)]);
    const maxN = Math.max(...orders.map((o) => o[1]));
    const good = orders.filter((o) => o[1] >= Math.max(5, maxN * 0.5));
    if (random && good.length) { const o = good[Math.floor(Math.random() * good.length)]; return o; }
    for (const o of orders) if (o[1] > bn) { bn = o[1]; best = o[0]; }
    return [best, bn];
  }

  function setCurve(a, b, p, quiet) {
    const msg = $('curveMsg');
    const err = EC.validateCurve(a, b, p);
    if (err) { msg.textContent = err; msg.className = 'msg'; return false; }
    S.C = EC.makeCurve(a, b, p);
    S.entered = { a, b, p };
    const [G, n] = pickG(S.C, false);
    S.G = G; S.n = n;
    S.k = 2 + Math.floor(Math.random() * Math.max(1, n - 3));
    if (n < 4) S.k = Math.max(1, n - 1);
    msg.textContent = quiet ? '' : `Curve accepted. 4a³ + 27b² ≡ ${EC.mod(4 * a ** 3 + 27 * b ** 2, p)} (mod ${p}), so it is non-singular.`;
    msg.className = 'msg ok';
    $('inA').value = a; $('inB').value = b; $('inP').value = p;
    document.querySelectorAll('.pv').forEach((e) => { e.textContent = p; });
    App.emit();
    return true;
  }

  function renderStats() {
    const C = S.C, N = C.points.length + 1;
    const h = N / S.n;
    $('curveStats').innerHTML = [
      ['field', `GF(${C.p})`], ['points on curve', `${C.points.length} + O = ${N}`],
      ['G', App.fmt(S.G)], ['order of G (n)', S.n], ['cofactor', Number.isInteger(h) ? h : '?'],
      ['G generates', S.n === N ? 'the whole group' : `${S.n} of ${N} points`]
    ].map(([k, v]) => `<span class="stat">${k}: <b>${v}</b></span>`).join('');
  }

  function renderGrid() {
    if (!S.C) return;
    const pub = S.C.mul(S.k, S.G);
    drawGrid($('gridCanvas'), S.C, { overlays: [{ pt: S.G, color: COL.g, label: 'G', ring: true }, { pt: pub, color: COL.q, label: 'Q = kG' }] });
    renderReal();
  }

  function renderReal() {
    const e = S.entered, c = $('realCanvas');
    const a = lift(e.a, e.p), b = lift(e.b, e.p);
    if (Math.abs(a) > 12 || Math.abs(b) > 12) {
      const { ctx, w, h } = Draw.setup(c); ctx.fillStyle = COL.dim; ctx.font = '13px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('Coefficients too large to draw the real curve nicely.', w / 2, h / 2); return;
    }
    drawReal(c, a, b);
  }

  /* ---------- 256-bit panel ---------- */
  function setupBig() {
    const sel = $('bigCurve');
    for (const [k, c] of Object.entries(EC256.CURVES)) sel.add(new Option(c.name, k));
    const hex = (v) => v.toString(16).padStart(64, '0');
    $('bigRun').addEventListener('click', () => {
      const c = EC256.CURVES[sel.value], E = EC256.make(c);
      const k = EC256.randomScalar(c.n);
      const t0 = performance.now(); const r = E.mul(k, c.G); const ms = performance.now() - t0;
      $('bigOut').textContent =
`Curve   ${c.name}
p       ${c.p.toString()}
        (${c.p.toString().length} decimal digits, ${c.p.toString(2).length} bits)
n       ${c.n.toString()}
        (number of points in G's subgroup, about 2^256)

k (private key, random)
        0x${hex(k)}
Q = kG (public key)
  x     0x${hex(r.R[0])}
  y     0x${hex(r.R[1])}

Forward work: ${r.doublings} doublings + ${r.additions} additions, ${ms.toFixed(1)} ms in your browser.
Reverse work: ~2^128 ≈ 3.4 × 10^38 group operations (Pollard's rho); brute force up to ~10^77.
This random key was generated locally and is discarded when you leave the page.`;
    });
  }

  /* ---------- Section 2: addition ---------- */
  const add = { A: null, B: null, turn: 0, rA: null, rB: null, rTurn: 0 };

  function explainFinite(C, A, B) {
    const p = C.p, d = C.addDetailed(A, B);
    if (A === null || B === null) return `A = ${App.fmt(A)}, B = ${App.fmt(B)}\nO is the identity: A + B = ${App.fmt(d.R)}`;
    const [x1, y1] = A, [x2, y2] = B;
    if (d.kind === 'inverse') return `A = ${App.fmt(A)}, B = ${App.fmt(B)}\nSame x, opposite y (y₁ + y₂ ≡ 0 mod ${p}): the line is vertical.\nA + B = O (point at infinity). B is the inverse of A.`;
    const l = d.lambda;
    let t = `A = ${App.fmt(A)}, B = ${App.fmt(B)}   (all arithmetic mod ${p})\n`;
    if (d.kind === 'double') {
      const num = EC.mod(3 * x1 * x1 + C.a, p), den = EC.mod(2 * y1, p), inv = EC.modInv(den, p);
      t += `Doubling, so use the tangent:\nλ = (3x₁² + a) / (2y₁) = ${num} / ${den}\n  = ${num} × ${den}⁻¹ = ${num} × ${inv} ≡ ${l}\n`;
    } else {
      const num = EC.mod(y2 - y1, p), den = EC.mod(x2 - x1, p), inv = EC.modInv(den, p);
      t += `Chord through A and B:\nλ = (y₂ − y₁) / (x₂ − x₁) = ${num} / ${den}\n  = ${num} × ${den}⁻¹ = ${num} × ${inv} ≡ ${l}\n`;
    }
    const x3 = d.R[0], y3 = d.R[1];
    t += `x₃ = λ² − x₁ − x₂ = ${l * l} − ${x1} − ${x2} ≡ ${x3}\n`;
    t += `y₃ = λ(x₁ − x₃) − y₁ = ${l}(${x1} − ${x3}) − ${y1} ≡ ${y3}\n`;
    t += `Third point on the line: (${x3}, ${EC.mod(-y3, p)}); reflect it to get\nR = A + B = (${x3}, ${y3})`;
    return t;
  }

  function renderAdd() {
    const C = S.C; if (!C) return;
    if (!add.A || !C.onCurve(add.A) || !C.points.some((P) => eq(P, add.A))) { add.A = C.points[0]; add.B = C.points[Math.min(5, C.points.length - 1)]; }
    if (add.B && !C.points.some((P) => eq(P, add.B))) add.B = add.B === null ? null : C.points[1 % C.points.length];
    const d = C.addDetailed(add.A, add.B), R = d.R;
    const ov = [{ pt: add.A, color: COL.a, label: 'A', ring: true }, { pt: add.B, color: COL.b, label: 'B', ring: true }];
    let modLine = null;
    if (add.A && add.B && d.kind !== 'inverse') {
      modLine = { lambda: d.lambda, x: add.A[0], y: add.A[1] };
      ov.push({ pt: [R[0], EC.mod(-R[1], C.p)], color: '#ffffff', hollow: true, label: '−R', r: 6 });
    } else if (add.A && add.B) modLine = { vertical: true, x: add.A[0] };
    if (R) ov.push({ pt: R, color: COL.r, label: 'R = A+B', r: 6 });
    drawGrid($('addCanvas'), C, { overlays: ov, modLine, infinityNote: R === null ? 'A + B = O (point at infinity)' : '' });
    $('addOut').textContent = explainFinite(C, add.A, add.B);
  }

  function renderRealAdd() {
    const e = S.entered; if (!e) return;
    const a = lift(e.a, e.p), b = lift(e.b, e.p), c = $('realAddCanvas'), out = $('realAddOut');
    if (Math.abs(a) > 12 || Math.abs(b) > 12) { drawReal(c, 0, 1); out.textContent = 'Coefficients too large; showing a standard curve (a=0, b=1) instead.'; }
    const aa = Math.abs(a) > 12 || Math.abs(b) > 12 ? 0 : a, bb = Math.abs(a) > 12 || Math.abs(b) > 12 ? 1 : b;
    const v = Draw.realView(aa, bb);
    const place = (x, sgn) => { const fx = v.f(x); return fx < 0 ? null : [x, sgn * Math.sqrt(fx)]; };
    const sig = `${a},${b}`; if (add.sig !== sig) { add.sig = sig; add.rA = null; }
    if (!add.rA) {
      // choose a starting pair whose sum stays inside the visible area
      outer: for (let dx = 0.9; dx < 6; dx += 0.3) for (let dy = 1.2; dy < 8; dy += 0.4) {
        const A0 = place(v.x0 + dx, 1), B0 = place(v.x0 + dy, -1);
        if (!A0 || !B0 || Math.abs(A0[0] - B0[0]) < 0.8) continue;
        const l0 = (B0[1] - A0[1]) / (B0[0] - A0[0]), x3 = l0 * l0 - A0[0] - B0[0], y3 = l0 * (A0[0] - x3) - A0[1];
        if (x3 < v.x1 - 0.7 && x3 > v.x0 + 0.3 && Math.abs(y3) < 5.5 && Math.abs(l0 * (x3 - A0[0]) + A0[1]) < 5.5) { add.rA = A0; add.rB = B0; break outer; }
      }
      if (!add.rA) { add.rA = place(v.x0 + 1.2, 1); add.rB = place(v.x0 + 3.4, -1); }
    }
    const A = add.rA, B = add.rB;
    let R = null, C3 = null, lam = null, txt = '';
    if (A && B) {
      const same = Math.abs(A[0] - B[0]) < 1e-9 && Math.abs(A[1] - B[1]) < 1e-9;
      if (Math.abs(A[0] - B[0]) < 1e-9 && !same) { txt = 'Vertical line: A + B = O (point at infinity).'; }
      else if (same && Math.abs(A[1]) < 1e-9) { txt = 'Tangent is vertical: A + A = O.'; }
      else {
        lam = same ? (3 * A[0] ** 2 + aa) / (2 * A[1]) : (B[1] - A[1]) / (B[0] - A[0]);
        const x3 = lam * lam - A[0] - B[0], y3 = lam * (A[0] - x3) - A[1];
        R = [x3, y3]; C3 = [x3, -y3];
        txt = `${same ? 'Tangent at A' : 'Chord through A and B'}: slope λ = ${lam.toFixed(3)}\nx₃ = λ² − x₁ − x₂ = ${x3.toFixed(3)}\ny₃ = λ(x₁ − x₃) − y₁ = ${y3.toFixed(3)}\nR = A + B = (${x3.toFixed(3)}, ${y3.toFixed(3)})${Math.abs(y3) > 7 || x3 > v.x1 ? '  [off the visible area]' : ''}`;
      }
    }
    drawReal(c, aa, bb, (ctx, M, vv, w, h) => {
      if (A && B && lam !== null) {
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.beginPath();
        const yAt = (x) => lam * (x - A[0]) + A[1];
        ctx.moveTo(M.sx(vv.x0), M.sy(yAt(vv.x0))); ctx.lineTo(M.sx(vv.x1), M.sy(yAt(vv.x1))); ctx.stroke();
        ctx.setLineDash([3, 4]); ctx.strokeStyle = COL.r; ctx.beginPath();
        ctx.moveTo(M.sx(C3[0]), M.sy(C3[1])); ctx.lineTo(M.sx(R[0]), M.sy(R[1])); ctx.stroke(); ctx.setLineDash([]);
      } else if (A && B) {
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(M.sx(A[0]), 0); ctx.lineTo(M.sx(A[0]), h); ctx.stroke(); ctx.setLineDash([]);
      }
      const lab = (P, col, t, hollow) => { if (!P) return; const x = M.sx(P[0]), y = M.sy(P[1]); if (y < -20 || y > h + 20) return; if (hollow) dot(ctx, x, y, 6, null, col); else dot(ctx, x, y, 6, col, '#0b1020'); ctx.fillStyle = col; ctx.font = 'bold 12px system-ui'; ctx.fillText(t, x + 9, y - 9); };
      lab(C3, '#fff', '−R', true); lab(R, COL.r, 'R'); lab(A, COL.a, 'A'); lab(B, COL.b, 'B');
    });
    out.textContent = txt;
  }

  function onGridPick(canvas, which) {
    canvas.addEventListener('click', (ev) => {
      const P = canvas._hit && canvas._hit(ev.clientX, ev.clientY);
      if (!P) return; which(P);
    });
  }

  function init() {
    const sel = $('preset');
    PRESETS.forEach((p, i) => sel.add(new Option(p[3], i)));
    sel.add(new Option('Custom…', 'custom'));
    sel.addEventListener('change', () => { if (sel.value !== 'custom') { const p = PRESETS[sel.value]; setCurve(p[0], p[1], p[2]); } });
    $('applyCurve').addEventListener('click', () => {
      const ok = setCurve(parseInt($('inA').value, 10), parseInt($('inB').value, 10), parseInt($('inP').value, 10));
      if (ok) sel.value = 'custom';
    });
    ['inA', 'inB', 'inP'].forEach((id) => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('applyCurve').click(); }));
    $('randomG').addEventListener('click', () => {
      const [G, n] = pickG(S.C, true); S.G = G; S.n = n; S.k = 2 + Math.floor(Math.random() * Math.max(1, n - 3)); App.emit();
    });
    onGridPick($('gridCanvas'), (P) => { S.G = P; S.n = S.C.orderOf(P); S.k = Math.min(S.k, Math.max(1, S.n - 1)) || 1; App.emit(); });

    // addition (finite)
    onGridPick($('addCanvas'), (P) => { if (add.turn === 0) add.A = P; else add.B = P; add.turn ^= 1; renderAdd(); });
    $('addDouble').addEventListener('click', () => { add.B = add.A; renderAdd(); });
    $('addNeg').addEventListener('click', () => { add.B = S.C.neg(add.A); renderAdd(); });
    $('addRandom').addEventListener('click', () => {
      const pts = S.C.points; add.A = pts[Math.floor(Math.random() * pts.length)]; add.B = pts[Math.floor(Math.random() * pts.length)]; renderAdd();
    });
    // addition (real)
    const rc = $('realAddCanvas');
    rc.addEventListener('click', (ev) => {
      const r = rc.getBoundingClientRect(), { M, v } = rc._real;
      const mx = ev.clientX - r.left, my = ev.clientY - r.top;
      let x = M.ix(mx), best = null;
      for (let d = 0; d < 9 && !best; d += 0.01) for (const xx of [x - d, x + d]) if (xx >= v.x0 && xx <= v.x1 && v.f(xx) >= 0) { best = xx; break; }
      if (best === null) return;
      const P = [best, (M.iy(my) >= 0 ? 1 : -1) * Math.sqrt(v.f(best))];
      if (add.rTurn === 0) add.rA = P; else add.rB = P; add.rTurn ^= 1; renderRealAdd();
    });
    $('realDouble').addEventListener('click', () => { add.rB = add.rA; renderRealAdd(); });

    App.on(() => { renderStats(); renderGrid(); renderAdd(); renderRealAdd(); });
    App.eachResize(() => { if (S.C) { renderGrid(); renderAdd(); renderRealAdd(); } });
    setupBig();
  }

  window.CurveUI = { init, setCurve, PRESETS };
})();
