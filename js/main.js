/* Start-up: wire modules together and load the first preset. */
(function () {
  'use strict';
  CurveUI.init();
  DlogUI.init();
  SecurityUI.init();
  LatticeUI.init();
  const p = CurveUI.PRESETS[0];
  CurveUI.setCurve(p[0], p[1], p[2], true);
  document.getElementById('curveMsg').textContent = 'Pick a preset, or enter your own a, b and prime p. Singular curves are rejected.';
  document.getElementById('curveMsg').className = 'msg ok';

  const open = document.getElementById('termsOpen');
  const close = document.getElementById('termsClose');
  if (open && close) {
    const all = () => document.querySelectorAll('#glossary details.term');
    open.addEventListener('click', () => all().forEach((d) => { d.open = true; }));
    close.addEventListener('click', () => all().forEach((d) => { d.open = false; }));
  }
  function openTerm(id) {
    const el = id && document.getElementById(id);
    if (el && el.matches('details.term')) el.open = true;
  }
  window.addEventListener('hashchange', () => openTerm(location.hash.slice(1)));
  openTerm(location.hash.slice(1));
  document.querySelectorAll('a[href^="#term-"]').forEach((a) => {
    a.addEventListener('click', () => openTerm(a.getAttribute('href').slice(1)));
  });

})();
