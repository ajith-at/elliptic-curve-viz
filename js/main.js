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
})();
