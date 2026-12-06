/* Sections 3 and 4: double-and-add animation and the brute-force ECDLP demo. */
(function () {
  'use strict';
  const { COL, drawGrid } = Draw;
  const $ = (id) => document.getElementById(id);
  const S = App.state;
  const eq = (P, Q) => (P === null || Q === null) ? P === Q : P[0] === Q[0] && P[1] === Q[1];
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Section 3 ---------- */
  const M = { steps: [], idx: 0, timer: null };

  function rebuild() {
    stop();
    M.steps = S.C.mulSteps(S.k, S.G); M.idx = 0;
    $('kInput').value = S.k;
    renderMul();
  }
  function stop() { if (M.timer) { clearInterval(M.timer); M.timer = null; } $('mPlay').textContent = M.idx >= M.steps.length - 1 ? '↻ Replay' : '▶ Play'; }
  function play() {
    if (M.timer) { stop(); return; }
    if (M.idx >= M.steps.length - 1) M.idx = 0;
    $('mPlay').textContent = '⏸ Pause';
    const delay = 1250 - Number($('mSpeed').value) * 110;
    M.timer = setInterval(() => { if (M.idx >= M.steps.length - 1) { stop(); return; } M.idx++; renderMul(); if (M.idx >= M.steps.length - 1) stop(); }, delay);
    if (M.idx === 0) { M.idx = 1; renderMul(); }
  }
  function stepTo(i) { stop(); M.idx = Math.max(0, Math.min(M.steps.length - 1, i)); renderMul(); }

  function describe(st) {
    const C = S.C, k = S.k;
    if (st.type === 'start') return `Start with R = O (the point at infinity, "zero"). We will read the bits of <b class="c-k">k = ${k}</b> from the top. Press <b>Play</b> or <b>▶|</b>.`;
    const d = st.detail, bit = st.bit;
    if (st.type === 'double') {
      const how = st.before === null ? 'O + O = O (nothing to double yet)' :
        d.kind === 'inverse' ? 'the tangent is vertical, so the result is O' : `tangent slope λ = ${d.lambda}`;
      return `<b>Bit ${st.bitIndex + 1} of ${st.bits.length} is ${bit}.</b> Always double: R ← 2R = 2 × ${App.fmt(st.before)} = <b class="c-r">${App.fmt(st.R)}</b><br><span class="small">(${how})</span>`;
    }
    const how = st.before === null ? 'O + G = G' : d.kind === 'double' ? `G equals R, so use the tangent, λ = ${d.lambda}` : d.kind === 'inverse' ? 'R and G are inverses, so the result is O' : `chord slope λ = ${d.lambda}`;
    return `<b>The bit is 1,</b> so also add G: R ← R + G = ${App.fmt(st.before)} + ${App.fmt(S.G)} = <b class="c-r">${App.fmt(st.R)}</b><br><span class="small">(${how})</span>`;
  }

  function renderMul() {
    const C = S.C, st = M.steps[M.idx], last = M.idx === M.steps.length - 1;
    const bits = S.k.toString(2), curBit = st.type === 'start' ? -1 : st.bitIndex;
    $('bitChips').innerHTML = [...bits].map((b, i) => {
      const done = last || i < curBit || (i === curBit && st.type === 'add');
      const cls = !last && i === curBit && st.type === 'double' ? 'now' : done ? 'done' : '';
      return `<span class="chip ${cls}">${b}</span>`;
    }).join('');
    let msg = describe(st);
    if (last) msg += `<br><b>Finished.</b> Public key <b class="c-q">Q = ${S.k}·G = ${App.fmt(st.R)}</b>.${S.k >= S.n ? ` (k ≥ n = ${S.n}, so it wraps around: kG = (k mod n)G.)` : ''}`;
    $('mulStatus').innerHTML = msg;
    const done = M.steps.slice(1, M.idx + 1);
    const dbl = done.filter((s) => s.type === 'double').length, ad = done.filter((s) => s.type === 'add').length;
    $('mulCounter').innerHTML = `So far: <b>${dbl}</b> doublings + <b>${ad}</b> additions = <b>${dbl + ad}</b> operations. Adding G one at a time would take <b>${S.k - 1}</b>.`;
    const tb = $('stepTable').tBodies[0];
    tb.innerHTML = M.steps.slice(1).map((s, i) => `<tr class="${i + 1 === M.idx ? 'act' : ''}"><td>${i + 1}</td><td>${s.bit}</td><td>${s.type === 'double' ? '2R' : 'R + G'}</td><td>${i + 1 <= M.idx ? App.fmt(s.R) : '·'}</td></tr>`).join('');
    const act = tb.querySelector('.act'); if (act) act.scrollIntoView({ block: 'nearest' });
    const trail = M.steps.slice(1, M.idx).map((s) => s.R);
    const ov = [{ pt: S.G, color: COL.g, label: 'G', ring: true }];
    if (last) ov.push({ pt: st.R, color: COL.q, label: 'Q = kG', r: 7, ring: true });
    else if (st.R) ov.push({ pt: st.R, color: COL.r, label: 'R', r: 6 });
    drawGrid($('mulCanvas'), C, { overlays: ov, trail, infinityNote: st.R === null && M.idx > 0 ? 'R = O (point at infinity)' : '' });
    $('mPrev').disabled = M.idx === 0; $('mNext').disabled = last;
    if (!M.timer) $('mPlay').textContent = last ? '↻ Replay' : '▶ Play';
  }

  /* ---------- Section 4 ---------- */
  const B = { t: 0, R: null, found: false, timer: null, trail: [] };
  const fwdOps = () => M.steps.length - 1;

  function bfReset() {
    if (B.timer) clearInterval(B.timer);
    Object.assign(B, { t: 0, R: null, found: false, timer: null, trail: [] });
    renderBf();
  }
  function bfStepOnce() {
    if (B.found) return;
    const target = S.C.mul(S.k, S.G);
    B.t++; B.R = S.C.add(B.R, S.G); B.trail.push(B.R);
    if (eq(B.R, target)) B.found = true;
    if (B.t > S.n + 2) B.found = true; // safety net
  }
  function bfRun() {
    if (B.timer) { clearInterval(B.timer); B.timer = null; return; }
    if (B.found) bfReset();
    const chunk = reduced ? S.n : Math.max(1, Math.ceil(S.n / 70));
    B.timer = setInterval(() => {
      for (let i = 0; i < chunk && !B.found; i++) bfStepOnce();
      renderBf();
      if (B.found) { clearInterval(B.timer); B.timer = null; }
    }, 70);
  }
  function renderBf() {
    const C = S.C, target = C.mul(S.k, S.G);
    const ov = [{ pt: S.G, color: COL.g, label: 'G', ring: true }, { pt: target, color: COL.q, label: 'Q (target)', r: 7, ring: true }];
    if (B.R && !B.found) ov.push({ pt: B.R, color: COL.r, label: `${B.t}G`, r: 6 });
    drawGrid($('bfCanvas'), C, { overlays: ov, trail: B.trail.slice(0, -1) });
    const fw = fwdOps();
    $('numFwd').textContent = fw; $('numRev').textContent = B.t;
    $('barFwd').style.width = Math.min(100, fw / S.n * 100) + '%';
    $('barRev').style.width = Math.min(100, B.t / S.n * 100) + '%';
    const reveal = $('bfReveal').checked ? `<b class="c-k">${S.k}</b>` : '<b class="c-k">?</b>';
    const st = $('bfStatus');
    if (B.found) {
      st.className = 'status found';
      st.innerHTML = `Found it after <b>${B.t}</b> tries: ${B.t}G = ${App.fmt(B.R)} = Q. Secret k = <b class="c-k">${B.t}</b>${S.k % S.n === B.t % S.n ? '' : ' (equivalent to your k, modulo n)'}.<br>The owner needed <b>${fw}</b> operations to compute Q; the attacker needed <b>${B.t}</b>. That is only ${(B.t / fw).toFixed(1)}× more on this toy curve.`;
    } else {
      st.className = 'status';
      st.innerHTML = B.t === 0 ? `The attacker knows G = ${App.fmt(S.G)} and Q = ${App.fmt(target)} but not k (secret k = ${reveal}). Press <b>Run</b> to try 1G, 2G, 3G…`
        : `Try ${B.t}: ${B.t}G = ${App.fmt(B.R)} ≠ Q. Keep going…`;
    }
  }

  function gapTable() {
    const rows = [8, 16, 32, 64, 128, 256], top = 39;
    $('gapTable').innerHTML = '<div class="gap">' + rows.map((n) => {
      const f = 1.5 * n, r = 2 ** (n / 2);
      const wf = Math.max(2, Math.log10(f) / top * 100), wr = Math.max(2, Math.log10(r) / top * 100);
      return `<div class="lbl">n=${n}</div><div class="bars">
        <div class="row"><div class="bar"><i class="fwd" style="width:${wf}%"></i></div><span>${App.sci(f)}</span></div>
        <div class="row"><div class="bar"><i class="rev" style="width:${wr}%"></i></div><span>${App.sci(r)}</span></div></div>`;
    }).join('') + '</div><p class="small"><span class="c-r">■</span> owner, forward &nbsp; <span class="c-k">■</span> attacker, reverse</p>';
  }

  function init() {
    $('kInput').addEventListener('change', () => {
      let k = parseInt($('kInput').value, 10); if (!Number.isFinite(k) || k < 1) k = 1; S.k = Math.min(k, 65535); App.emit();
    });
    $('kRandom').addEventListener('click', () => { S.k = 2 + Math.floor(Math.random() * Math.max(1, S.n - 3)); App.emit(); });
    $('mPlay').addEventListener('click', play);
    $('mNext').addEventListener('click', () => stepTo(M.idx + 1));
    $('mPrev').addEventListener('click', () => stepTo(M.idx - 1));
    $('mReset').addEventListener('click', () => stepTo(0));
    $('mSpeed').addEventListener('input', () => { if (M.timer) { stop(); play(); } });
    $('bfStart').addEventListener('click', bfRun);
    $('bfStep').addEventListener('click', () => { if (B.timer) { clearInterval(B.timer); B.timer = null; } bfStepOnce(); renderBf(); });
    $('bfFinish').addEventListener('click', () => { if (B.timer) { clearInterval(B.timer); B.timer = null; } while (!B.found) bfStepOnce(); renderBf(); });
    $('bfReset').addEventListener('click', bfReset);
    $('bfReveal').addEventListener('change', renderBf);
    App.on(() => { rebuild(); bfReset(); });
    App.eachResize(() => { if (S.C && M.steps.length) { renderMul(); renderBf(); } });
    gapTable();
  }
  window.DlogUI = { init };
})();
