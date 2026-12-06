/* Elliptic curve arithmetic over a small prime field GF(p).
   Curve: y^2 = x^3 + ax + b (mod p). The point at infinity is `null`.
   Pure functions, no DOM, so they can be unit-tested in Node. */
(function (root) {
  'use strict';

  function mod(n, p) { return ((n % p) + p) % p; }

  function modInv(a, p) {
    a = mod(a, p);
    if (a === 0) throw new Error('No inverse for 0');
    let [r0, r1] = [p, a], [t0, t1] = [0, 1];
    while (r1 !== 0) {
      const q = Math.floor(r0 / r1);
      [r0, r1] = [r1, r0 - q * r1];
      [t0, t1] = [t1, t0 - q * t1];
    }
    return mod(t0, p);
  }

  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  }

  function isSingular(a, b, p) { return mod(4 * a ** 3 + 27 * b ** 2, p) === 0; }

  function validateCurve(a, b, p) {
    if (![a, b, p].every(Number.isInteger)) return 'Please enter whole numbers for a, b and p.';
    if (!isPrime(p)) return 'p must be prime.';
    if (p < 5) return 'p must be at least 5.';
    if (p > 1009) return 'Keep p at 1009 or below so the grid stays readable.';
    if (isSingular(a, b, p)) return 'Singular curve: 4a\u00B3 + 27b\u00B2 \u2261 0 (mod p). Pick different a and b.';
    return null;
  }

  function makeCurve(a, b, p) {
    const err = validateCurve(a, b, p);
    if (err) throw new Error(err);
    a = mod(a, p); b = mod(b, p);
    const points = [];
    for (let x = 0; x < p; x++) {
      const rhs = mod(x ** 3 + a * x + b, p);
      for (let y = 0; y < p; y++) if (mod(y * y, p) === rhs) points.push([x, y]);
    }
    const onCurve = (P) => P === null || mod(P[1] * P[1], p) === mod(P[0] ** 3 + a * P[0] + b, p);

    /* add() returns {R, kind, lambda, note}; kind explains which rule fired */
    function addDetailed(P, Q) {
      if (P === null) return { R: Q, kind: 'identity', lambda: null };
      if (Q === null) return { R: P, kind: 'identity', lambda: null };
      const [x1, y1] = P, [x2, y2] = Q;
      if (x1 === x2 && mod(y1 + y2, p) === 0) return { R: null, kind: 'inverse', lambda: null };
      let lambda, kind;
      if (x1 === x2 && y1 === y2) {
        lambda = mod((3 * x1 * x1 + a) * modInv(2 * y1, p), p); kind = 'double';
      } else {
        lambda = mod((y2 - y1) * modInv(x2 - x1, p), p); kind = 'add';
      }
      const x3 = mod(lambda * lambda - x1 - x2, p);
      const y3 = mod(lambda * (x1 - x3) - y1, p);
      return { R: [x3, y3], kind, lambda };
    }
    const add = (P, Q) => addDetailed(P, Q).R;
    const neg = (P) => (P === null ? null : [P[0], mod(-P[1], p)]);

    function mulNaive(k, P) {
      let R = null;
      for (let i = 0; i < k; i++) R = add(R, P);
      return R;
    }

    /* Left-to-right double-and-add, recording every step */
    function mulSteps(k, P) {
      const bits = k.toString(2);
      const steps = [];
      let R = null;
      steps.push({ type: 'start', bitIndex: -1, bit: null, R, bits });
      for (let i = 0; i < bits.length; i++) {
        const d = addDetailed(R, R);
        const before = R;
        R = d.R;
        steps.push({ type: 'double', bitIndex: i, bit: bits[i], before, operand: before, R, detail: d, bits });
        if (bits[i] === '1') {
          const a2 = addDetailed(R, P);
          const b2 = R;
          R = a2.R;
          steps.push({ type: 'add', bitIndex: i, bit: bits[i], before: b2, operand: P, R, detail: a2, bits });
        }
      }
      return steps;
    }
    const mul = (k, P) => {
      let R = null;
      for (const bit of k.toString(2)) { R = add(R, R); if (bit === '1') R = add(R, P); }
      return R;
    };

    /* order of P by repeated addition */
    function orderOf(P) {
      if (P === null) return 1;
      let R = P, n = 1;
      while (R !== null) { R = add(R, P); n++; if (n > p * 2 + 10) return -1; }
      return n;
    }

    return { a, b, p, points, onCurve, add, addDetailed, neg, mul, mulNaive, mulSteps, orderOf };
  }

  const api = { mod, modInv, isPrime, isSingular, validateCurve, makeCurve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EC = api;
})(typeof window !== 'undefined' ? window : globalThis);
