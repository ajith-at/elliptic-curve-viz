/* Section 7: a 2-D lattice, good vs bad basis, and the size table. */
(function () {
  'use strict';
  const { COL, setup, dot } = Draw;
  const $ = (id) => document.getElementById(id);

  const G1 = [1.0, 0.25], G2 = [-0.3, 0.95];                           // good basis: short, near-orthogonal
  const U1 = [5 * G1[0] + 4 * G2[0], 5 * G1[1] + 4 * G2[1]];           // bad basis: same lattice, long, near-parallel
  const U2 = [6 * G1[0] + 5 * G2[0], 6 * G1[1] + 5 * G2[1]];           // (unimodular transform [[5,4],[6,5]], det = 1)
  const VIEW = 7;
  const st = { H: [0, 0], ang: 0.8, T: [0, 0], dragging: false };

  const comb = (b1, b2, i, j) => [i * b1[0] + j * b2[0], i * b1[1] + j * b2[1]];
  function babai(b1, b2, t) { // solve [b1 b2] c = t, round, rebuild
    const det = b1[0] * b2[1] - b2[0] * b1[1];
    const c1 = (t[0] * b2[1] - b2[0] * t[1]) / det, c2 = (b1[0] * t[1] - t[0] * b1[1]) / det;
    return comb(b1, b2, Math.round(c1), Math.round(c2));
  }
  function nearest(t) {
    const g = babai(G1, G2, t); let best = g, bd = Infinity;
    const det = G1[0] * G2[1] - G2[0] * G1[1];
    const c1 = Math.round((t[0] * G2[1] - G2[0] * t[1]) / det), c2 = Math.round((G1[0] * t[1] - t[0] * G1[1]) / det);
    for (let i = c1 - 3; i <= c1 + 3; i++) for (let j = c2 - 3; j <= c2 + 3; j++) {
      const P = comb(G1, G2, i, j), d = Math.hypot(P[0] - t[0], P[1] - t[1]);
      if (d < bd - 1e-9) { bd = d; best = P; }
    }
    return best;
  }
  const same = (P, Q) => Math.hypot(P[0] - Q[0], P[1] - Q[1]) < 1e-6;
  const dist = (P, Q) => Math.hypot(P[0] - Q[0], P[1] - Q[1]);
  const noiseMag = () => Number($('latNoise').value) / 100 * 0.9;

  function newChallenge() {
    st.H = comb(G1, G2, Math.floor(Math.random() * 7) - 3, Math.floor(Math.random() * 7) - 3);
    st.ang = Math.random() * Math.PI * 2; applyNoise();
  }
  function applyNoise() {
    const m = noiseMag(); st.T = [st.H[0] + m * Math.cos(st.ang), st.H[1] + m * Math.sin(st.ang)]; render();
  }

  function render() {
    const c = $('latCanvas'), { ctx, w, h } = setup(c);
    const sx = (x) => w / 2 + x / VIEW * (w / 2), sy = (y) => h / 2 - y / VIEW * (h / 2);
    c._map = { ix: (px) => (px - w / 2) / (w / 2) * VIEW, iy: (py) => -(py - h / 2) / (h / 2) * VIEW };
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
      const P = comb(G1, G2, i, j); if (Math.abs(P[0]) > VIEW || Math.abs(P[1]) > VIEW) continue;
      dot(ctx, sx(P[0]), sy(P[1]), 2.6, COL.pt);
    }
    const arrow = (v, col, wd) => {
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(sx(0), sy(0)); ctx.lineTo(sx(v[0]), sy(v[1])); ctx.stroke();
      const a = Math.atan2(-(v[1]), v[0]), x = sx(v[0]), y = sy(v[1]);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10 * Math.cos(a - 0.4), y + 10 * Math.sin(a - 0.4)); ctx.lineTo(x - 10 * Math.cos(a + 0.4), y + 10 * Math.sin(a + 0.4)); ctx.fill();
    };
    if ($('latBad').checked) { arrow(U1, COL.bad, 1.5); arrow(U2, COL.bad, 1.5); }
    arrow(G1, COL.good, 3); arrow(G2, COL.good, 3);

    const T = st.T, truth = nearest(T), good = babai(G1, G2, T), bad = babai(U1, U2, T);
    dot(ctx, sx(st.H[0]), sy(st.H[1]), 9, null, COL.g);
    // result lines
    ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.strokeStyle = COL.good; ctx.beginPath(); ctx.moveTo(sx(T[0]), sy(T[1])); ctx.lineTo(sx(good[0]), sy(good[1])); ctx.stroke();
    ctx.strokeStyle = COL.bad; ctx.beginPath(); ctx.moveTo(sx(T[0]), sy(T[1])); ctx.lineTo(sx(bad[0]), sy(bad[1])); ctx.stroke(); ctx.setLineDash([]);
    dot(ctx, sx(good[0]), sy(good[1]), 6, null, COL.good);
    ctx.strokeStyle = COL.bad; ctx.lineWidth = 2.5; const bx = sx(bad[0]), by = sy(bad[1]);
    ctx.beginPath(); ctx.moveTo(bx - 6, by - 6); ctx.lineTo(bx + 6, by + 6); ctx.moveTo(bx + 6, by - 6); ctx.lineTo(bx - 6, by + 6); ctx.stroke();
    dot(ctx, sx(T[0]), sy(T[1]), 6, '#fff', '#0b1020');
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.fillText('target', sx(T[0]) + 9, sy(T[1]) - 8);

    const fmt = (P) => `(${P[0].toFixed(2)}, ${P[1].toFixed(2)})`;
    const gOk = same(good, truth), bOk = same(bad, truth);
    $('latOut').innerHTML =
      `<div class="lo" style="--c:${COL.g}">Closest lattice point to the target: <b>${fmt(truth)}</b>${same(truth, st.H) ? ' (the hidden point)' : ' (not the original hidden point: too noisy to be sure)'}</div>
       <div class="lo" style="--c:${COL.good}"><span class="c-good">Good basis</span> rounds to ${fmt(good)}: <b>${gOk ? '✓ correct' : '✗ wrong, off by ' + dist(good, truth).toFixed(2)}</b></div>
       <div class="lo" style="--c:${COL.bad}"><span class="c-bad">Bad basis</span> rounds to ${fmt(bad)}: <b>${bOk ? '✓ correct' : '✗ wrong, off by ' + dist(bad, truth).toFixed(2)}</b></div>`;
    c._state = { good, bad, truth };
  }

  const fmtN = (n) => n.toLocaleString('en-AU');
  function sizes() {
    const kem = [['X25519 (classical)', 32, 32], ['ECDH P-256 (classical)', 64, 64], ['ML-KEM-512', 800, 768], ['ML-KEM-768', 1184, 1088], ['ML-KEM-1024', 1568, 1568]];
    const sig = [['Ed25519 (classical)', 32, 64], ['ECDSA P-256 (classical)', 64, 64], ['ML-DSA-44', 1312, 2420], ['ML-DSA-65', 1952, 3309], ['ML-DSA-87', 2592, 4627]];
    const max = 4627;
    const rows = (list) => list.map(([n, a, b]) => {
      const cls = /classical/.test(n);
      return `<div class="size"><span>${n}</span><div>
        <div class="bar"><i class="${cls ? 'fwd' : 'rev'}" style="width:${Math.max(0.8, a / max * 100)}%"></i></div>
        <div class="bar" style="margin-top:3px"><i class="${cls ? 'fwd' : 'rev'}" style="width:${Math.max(0.8, b / max * 100)}%;opacity:.6"></i></div></div>
        <b>${fmtN(a)} / ${fmtN(b)}</b></div>`;
    }).join('');
    $('sizeTable').innerHTML =
      `<div class="sizehead">Key establishment: public key / ciphertext (or key share), bytes</div>${rows(kem)}
       <div class="sizehead">Signatures: public key / signature, bytes</div>${rows(sig)}
       <p class="small">Top bar: public key. Lower bar: ciphertext or signature. Classical figures are raw encodings (X25519/Ed25519 32-byte keys; P-256 as x‖y, signature as r‖s); real protocols add framing. ML-KEM-768 and ML-DSA-65 are the commonly recommended middle parameter sets.</p>`;
  }

  function init() {
    const c = $('latCanvas'); c.classList.add('drag');
    const move = (ev) => { const r = c.getBoundingClientRect(); st.T = [c._map.ix(ev.clientX - r.left), c._map.iy(ev.clientY - r.top)]; render(); };
    c.addEventListener('pointerdown', (ev) => { st.dragging = true; c.setPointerCapture(ev.pointerId); move(ev); });
    c.addEventListener('pointermove', (ev) => { if (st.dragging) move(ev); });
    c.addEventListener('pointerup', () => { st.dragging = false; });
    c.addEventListener('pointercancel', () => { st.dragging = false; });
    $('latNoise').addEventListener('input', applyNoise);
    $('latBad').addEventListener('change', render);
    $('latNew').addEventListener('click', newChallenge);
    App.eachResize(render);
    sizes(); newChallenge();
  }
  window.LatticeUI = { init, babai, G1, G2, U1, U2 };
})();
