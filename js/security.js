/* Sections 5 and 6: classical strength, quantum period finding, resource estimates, the cliff. */
(function () {
  'use strict';
  const { COL, setup } = Draw;
  const $ = (id) => document.getElementById(id);
  const S = App.state;

  /* NIST SP 800-57 Pt 1 Rev 5, Table 2 (comparable strengths) */
  const NIST = [
    { ecc: 160, sec: 80, rsa: 1024, note: 'legacy, no longer acceptable' },
    { ecc: 224, sec: 112, rsa: 2048, note: '' },
    { ecc: 256, sec: 128, rsa: 3072, note: 'P-256, secp256k1, Curve25519 class' },
    { ecc: 384, sec: 192, rsa: 7680, note: 'P-384' },
    { ecc: 521, sec: 256, rsa: 15360, note: 'P-521 (listed in the 512+ band)' }
  ];
  const SPEEDS = [
    ['A fast CPU core: 10⁹ operations/s', 1e9],
    ['A big GPU cluster: 10¹² operations/s', 1e12],
    ['An exascale supercomputer: 10¹⁸ operations/s', 1e18],
    ['A thousand exascale machines: 10²¹ operations/s', 1e21]
  ];
  const YEAR = 3.156e7, UNIVERSE = 1.38e10;

  function fmtTime(sec) {
    if (sec < 60) return `${sec.toFixed(1)} seconds`;
    if (sec < 3600) return `${(sec / 60).toFixed(1)} minutes`;
    if (sec < 86400) return `${(sec / 3600).toFixed(1)} hours`;
    if (sec < YEAR) return `${(sec / 86400).toFixed(1)} days`;
    return `${App.sci(sec / YEAR)} years`;
  }

  function renderClassical() {
    const r = NIST[$('eccSize').selectedIndex];
    $('eqOut').innerHTML =
      `<div class="eqrow"><span>Elliptic curve key</span><b>${r.ecc} bits</b></div>
       <div class="eqrow"><span>Best classical attack (Pollard's rho ≈ √n)</span><b>≈ 2${App.sup(r.sec)}</b></div>
       <div class="eqrow"><span>Security strength</span><b>${r.sec} bits</b></div>
       <div class="eqrow"><span>Comparable RSA modulus</span><b>${r.rsa.toLocaleString('en-AU')} bits</b></div>
       <div class="eqrow"><span>RSA key is bigger by</span><b>${(r.rsa / r.ecc).toFixed(1)}×</b></div>
       <p class="small">${r.note}</p>`;
    const sp = SPEEDS[$('speedSel').selectedIndex][1];
    const ops = 2 ** r.sec, secs = ops / sp;
    $('timeHead').innerHTML = `How long is 2${App.sup(r.sec)} operations?`;
    const years = secs / YEAR;
    $('timeOut').innerHTML =
      `<div class="eqrow"><span>Operations needed</span><b>${App.sci(ops)}</b></div>
       <div class="big-num">${fmtTime(secs)}</div>
       <div>${years > 1 ? `≈ <b>${years >= UNIVERSE ? App.sci(years / UNIVERSE) + '×' : (years / UNIVERSE).toFixed(3) + '×'}</b> the age of the universe (13.8 billion years)` : 'Within reach of a patient attacker, which is why 80-bit security is retired.'}</div>`;
  }

  /* ---------- Period finding ---------- */
  let periodCache = null;
  function periodData() {
    const key = `${S.C.a},${S.C.b},${S.C.p},${S.G}`;
    if (periodCache && periodCache.key === key) return periodCache;
    const n = S.n, m = Math.max(2, Math.ceil(240 / n)), N = n * m;
    const f = new Float64Array(N); let R = null;
    for (let j = 0; j < N; j++) { f[j] = R === null ? 0 : R[0] + 1; R = S.C.add(R, S.G); }
    const mean = f.reduce((s, v) => s + v, 0) / N;
    const cosT = new Float64Array(N), sinT = new Float64Array(N);
    for (let i = 0; i < N; i++) { cosT[i] = Math.cos(2 * Math.PI * i / N); sinT[i] = Math.sin(2 * Math.PI * i / N); }
    const half = N >> 1, mag = new Float64Array(half + 1);
    for (let u = 1; u <= half; u++) {
      let re = 0, im = 0;
      for (let j = 0; j < N; j++) { const idx = (u * j) % N; const v = f[j] - mean; re += v * cosT[idx]; im -= v * sinT[idx]; }
      mag[u] = Math.hypot(re, im);
    }
    return (periodCache = { key, n, m, N, f, mag, half });
  }

  function renderPeriod() {
    const c = $('periodCanvas'), { ctx, w, h } = setup(c), d = periodData();
    $('ordN').textContent = d.n;
    const padL = 34, padR = 10, topH = h * 0.46, botY = h * 0.56, botH = h * 0.34;
    ctx.font = '11px system-ui'; ctx.fillStyle = COL.dim;
    ctx.fillText('x-coordinate of jG, j = 0 … ' + (d.N - 1), padL, 12);
    const iw = w - padL - padR, maxF = S.C.p;
    ctx.lineWidth = Math.max(1, Math.min(3, iw / d.N * 0.8));
    for (let j = 0; j < d.N; j++) {
      const x = padL + (j + 0.5) / d.N * iw, y = d.f[j] / maxF * (topH - 22);
      ctx.strokeStyle = `hsl(${(j % d.n) / d.n * 300 + 20},80%,62%)`;
      ctx.beginPath(); ctx.moveTo(x, topH); ctx.lineTo(x, topH - y); ctx.stroke();
    }
    ctx.strokeStyle = COL.g; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
    for (let r = 1; r * d.n < d.N; r++) { const x = padL + r * d.n / d.N * iw; ctx.beginPath(); ctx.moveTo(x, 16); ctx.lineTo(x, topH); ctx.stroke(); }
    ctx.setLineDash([]); ctx.fillStyle = COL.g; ctx.fillText(`period = ${d.n}`, padL + d.n / d.N * iw + 4, 26);
    ctx.strokeStyle = COL.axis; ctx.beginPath(); ctx.moveTo(padL, topH); ctx.lineTo(w - padR, topH); ctx.stroke();
    // spectrum
    ctx.fillStyle = COL.dim; ctx.fillText('Fourier spectrum: spikes at multiples of N/period', padL, botY - 6);
    const maxM = Math.max(...d.mag);
    for (let u = 1; u <= d.half; u++) {
      const x = padL + u / d.half * iw, y = d.mag[u] / maxM * botH;
      const spike = u % d.m === 0;
      ctx.strokeStyle = spike ? COL.q : 'rgba(165,176,214,.35)'; ctx.lineWidth = spike ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(x, botY + botH); ctx.lineTo(x, botY + botH - y); ctx.stroke();
    }
    ctx.strokeStyle = COL.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padL, botY + botH); ctx.lineTo(w - padR, botY + botH); ctx.stroke();
    ctx.fillStyle = COL.q; ctx.textAlign = 'right';
    ctx.fillText(`spike spacing ${d.m} → period = N/${d.m} = ${d.n}`, w - padR, botY + botH + 14); ctx.textAlign = 'left';
  }

  function renderStripes() {
    const c = $('stripeCanvas'), { ctx, w, h } = setup(c), n = S.n, k = S.k % n;
    $('stripeK').textContent = S.k;
    const m = 22, size = Math.min(w, h) - m - 6, dim = Math.min(n, 160), cell = size / dim;
    for (let j = 0; j < dim; j++) for (let i = 0; i < dim; i++) {
      const a = Math.floor(i * n / dim), b = Math.floor(j * n / dim);
      ctx.fillStyle = `hsl(${((a + b * k) % n) / n * 330},75%,${50}%)`;
      ctx.fillRect(m + i * cell, h - m - (j + 1) * cell, cell + 0.6, cell + 0.6);
    }
    ctx.fillStyle = COL.dim; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('a →', m + size / 2, h - 6); ctx.save(); ctx.translate(10, h - m - size / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('b →', 0, 0); ctx.restore();
  }

  /* ---------- Resource estimates ---------- */
  const SHOR_BITS = [192, 256, 384, 521];
  const logicalQubits = (n) => 9 * n + 2 * Math.ceil(Math.log2(n)) + 10;
  const toffoli = (n) => 448 * n ** 3 * Math.log2(n) + 4090 * n ** 3;
  function renderShor() {
    const n = SHOR_BITS[$('shorBits').selectedIndex];
    const classical = 2 ** (n / 2);
    $('shorOut').innerHTML =
      `<div class="eqrow"><span>Logical qubits (estimate)</span><b>≈ ${logicalQubits(n).toLocaleString('en-AU')}</b></div>
       <div class="eqrow"><span>Toffoli gates, upper bound (estimate)</span><b>≈ ${App.sci(toffoli(n))}</b></div>
       <div class="eqrow"><span>Best classical attack for comparison (≈ 2<sup>n/2</sup>)</span><b>≈ ${App.sci(classical)}</b></div>
       <div class="eqrow"><span>Growth with key size</span><b>polynomial (~n³ log n) vs exponential</b></div>`;
  }

  /* ---------- The cliff ---------- */
  const THR_ECC = logicalQubits(256), THR_RSA = 2 * 3072 + 3;
  const LINES = [
    { id: 'rsa', name: 'RSA-3072 (Shor)', color: COL.g, bits: 128, thr: THR_RSA, after: 0, w: 7, alpha: 0.5 },
    { id: 'ecc', name: 'ECC P-256 (Shor)', color: COL.k, bits: 128, thr: THR_ECC, after: 0, w: 3 },
    { id: 'aes', name: 'AES-256 (Grover)', color: COL.q, bits: 256, thr: THR_ECC, after: 128, w: 3 },
    { id: 'pqc', name: 'ML-DSA-65 (no known attack)', color: COL.r, bits: 192, thr: Infinity, after: 192, w: 3 }
  ];
  const q2x = (q) => (Math.log10(q) - 1) / 4;
  const sliderQ = () => 10 ** (1 + Number($('cliffSlider').value) / 1000 * 4);

  function renderCliff() {
    const c = $('cliffCanvas'), { ctx, w, h } = setup(c);
    const L = 44, R = 26, T = 14, B = 34, iw = w - L - R, ih = h - T - B;
    const X = (q) => L + q2x(q) * iw, Y = (b) => T + (1 - b / 270) * ih;
    // broken zone
    ctx.fillStyle = 'rgba(255,107,107,.08)'; ctx.fillRect(X(THR_ECC), T, L + iw - X(THR_ECC), ih);
    ctx.font = '11px system-ui'; ctx.fillStyle = COL.dim; ctx.textAlign = 'right';
    for (const b of [0, 64, 128, 192, 256]) { ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(L, Y(b)); ctx.lineTo(L + iw, Y(b)); ctx.stroke(); ctx.fillText(b, L - 6, Y(b) + 4); }
    ctx.textAlign = 'center';
    [10, 100, 1000, 10000, 100000].forEach((q) => { ctx.fillText(q.toLocaleString('en-AU'), X(q), h - 18); ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(X(q), T); ctx.lineTo(X(q), T + ih); ctx.stroke(); });
    ctx.fillText('Fault-tolerant quantum computer size (logical qubits, log scale)', L + iw / 2, h - 3);
    ctx.save(); ctx.translate(11, T + ih / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('Security (bits)', 0, 0); ctx.restore();
    const xmax = L + iw;
    for (const ln of LINES) {
      ctx.strokeStyle = ln.color; ctx.lineWidth = ln.w; ctx.globalAlpha = ln.alpha || 1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(L, Y(ln.bits));
      if (ln.thr < Infinity) { ctx.lineTo(X(ln.thr), Y(ln.bits)); ctx.lineTo(X(ln.thr), Y(ln.after)); }
      ctx.lineTo(xmax, Y(ln.thr < Infinity ? ln.after : ln.bits)); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = COL.dim; ctx.textAlign = 'right';
    ctx.fillText(`ECC-256 ≈ ${THR_ECC.toLocaleString('en-AU')}`, X(THR_ECC) - 6, Y(100));
    ctx.textAlign = 'left';
    ctx.fillText(`RSA-3072 ≈ ${THR_RSA.toLocaleString('en-AU')}`, X(THR_RSA) + 6, Y(100));
    ctx.fillStyle = COL.bad; ctx.textAlign = 'right'; ctx.fillText('collapse: no gradual slope', xmax, Y(25)); ctx.textAlign = 'left';
    // legend
    let ly = Y(88); ctx.textAlign = 'left';
    for (const ln of LINES) { ctx.fillStyle = ln.color; ctx.fillRect(L + 10, ly - 7, 14, 4); ctx.fillStyle = '#e6ebff'; ctx.fillText(ln.name, L + 30, ly - 2); ly += 15; }
    // marker
    const q = sliderQ();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(q), T); ctx.lineTo(X(q), T + ih); ctx.stroke(); ctx.setLineDash([]);
    const val = (ln) => (q >= ln.thr ? ln.after : ln.bits);
    for (const ln of LINES) { ctx.beginPath(); ctx.arc(X(q), Y(val(ln)), 5, 0, 7); ctx.fillStyle = ln.color; ctx.fill(); ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 1.5; ctx.stroke(); }
    $('cliffVal').textContent = `${Math.round(q).toLocaleString('en-AU')} logical qubits`;
    const card = (ln, extra) => {
      const v = val(ln), broken = (ln.id === 'ecc' || ln.id === 'rsa') && q >= ln.thr;
      const label = broken ? '≈ 0 bits' : ln.id === 'pqc' ? '~192 bits (NIST cat. 3)' : `${v} bits`;
      return `<div class="ro ${broken ? 'broken' : ''}" style="--c:${ln.color}">${ln.name}<b>${label}</b>${extra(broken, ln)}</div>`;
    };
    $('cliffReadout').innerHTML = LINES.slice().reverse().map((ln) => card(ln, (broken) =>
      broken ? 'broken: key recovered in polynomial time' :
      ln.id === 'aes' ? (q >= ln.thr ? 'halved by Grover, still strong' : 'unaffected so far') :
      ln.id === 'pqc' ? 'no known quantum attack' : 'unaffected so far')).join('');
  }

  function init() {
    NIST.forEach((r) => $('eccSize').add(new Option(`${r.ecc}-bit curve`, r.ecc)));
    $('eccSize').selectedIndex = 2;
    SPEEDS.forEach((s) => $('speedSel').add(new Option(s[0], s[1])));
    $('speedSel').selectedIndex = 2;
    $('eccSize').addEventListener('change', renderClassical);
    $('speedSel').addEventListener('change', renderClassical);
    SHOR_BITS.forEach((n) => $('shorBits').add(new Option(`${n}-bit curve`, n)));
    $('shorBits').selectedIndex = 1;
    $('shorBits').addEventListener('change', renderShor);
    $('cliffSlider').addEventListener('input', renderCliff);
    renderClassical(); renderShor();
    App.on(() => { renderPeriod(); renderStripes(); });
    App.eachResize(() => { renderCliff(); if (S.C) { renderPeriod(); renderStripes(); } });
    renderCliff();
  }
  window.SecurityUI = { init, logicalQubits, toffoli };
})();
