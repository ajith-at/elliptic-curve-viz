'use strict';
const assert = require('assert');
const EC = require('../js/ec.js');

let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };

// Presets must be valid
const presets = [[2,3,97],[1,1,23],[2,2,17],[-1,1,101],[0,7,67],[3,8,127]];
for (const [a,b,p] of presets) {
  ok(EC.validateCurve(a,b,p) === null, `preset ${a},${b},${p} valid`);
  const C = EC.makeCurve(a,b,p);
  ok(C.points.length > 0, 'has points');
  ok(C.points.every(P => C.onCurve(P)), 'all enumerated points on curve');
  // Hasse bound: |#E - (p+1)| <= 2 sqrt(p)
  const N = C.points.length + 1;
  ok(Math.abs(N - (p + 1)) <= 2 * Math.sqrt(p), `Hasse bound for p=${p}`);

  const pts = [null, ...C.points];
  // closure, identity, inverse, commutativity (all pairs for small, sampled for large)
  for (const P of pts) {
    ok(C.add(P, null) === P || JSON.stringify(C.add(P,null)) === JSON.stringify(P), 'identity');
    ok(C.add(P, C.neg(P)) === null, 'P + (-P) = O');
    for (const Q of pts.length < 60 ? pts : pts.filter((_, i) => i % 7 === 0)) {
      const R = C.add(P, Q);
      ok(C.onCurve(R), 'closure');
      ok(JSON.stringify(R) === JSON.stringify(C.add(Q, P)), 'commutative');
    }
  }
  // associativity on a sample
  const s = pts.filter((_, i) => i % 5 === 0).slice(0, 12);
  for (const P of s) for (const Q of s) for (const R of s)
    ok(JSON.stringify(C.add(C.add(P,Q),R)) === JSON.stringify(C.add(P,C.add(Q,R))), 'associative');

  // scalar multiplication: double-and-add == naive repeated addition, and steps agree
  for (const G of C.points.slice(0, 6)) {
    const n = C.orderOf(G);
    ok(C.mul(n, G) === null, `n*G = infinity (p=${p}, order ${n})`);
    ok(N % n === 0, 'order divides group order (Lagrange)');
    for (let k = 0; k <= Math.min(3 * n, 300); k++) {
      const a1 = C.mul(k, G), a2 = C.mulNaive(k, G);
      ok(JSON.stringify(a1) === JSON.stringify(a2), `mul vs naive k=${k}`);
      if (k > 0) {
        const st = C.mulSteps(k, G);
        ok(JSON.stringify(st[st.length - 1].R) === JSON.stringify(a2), 'mulSteps final');
      }
    }
  }
}

// Brute force discrete log recovers a valid k for every kG
{
  const C = EC.makeCurve(2,3,97);
  const G = C.points[0]; const n = C.orderOf(G);
  for (let k = 1; k < n; k++) {
    const target = C.mul(k, G);
    let found = 0, R = null;
    for (let t = 1; t <= n; t++) { R = C.add(R, G); if (JSON.stringify(R) === JSON.stringify(target)) { found = t; break; } }
    ok(found === k, `brute force finds k=${k}`);
  }
}

// Known textbook check: y^2 = x^3 + 2x + 2 mod 17, G=(5,1), order 19, 2G=(6,3)
{
  const C = EC.makeCurve(2,2,17);
  ok(JSON.stringify(C.mul(2,[5,1])) === '[6,3]', '2G=(6,3)');
  ok(C.orderOf([5,1]) === 19, 'order 19');
  ok(JSON.stringify(C.mul(19,[5,1])) === 'null', '19G = O');
  ok(C.points.length + 1 === 19, 'group order 19');
}

// Singular curves rejected; non-prime p rejected
ok(EC.validateCurve(0,0,97) !== null, 'a=b=0 singular');
ok(EC.validateCurve(-3,2,97) !== null, 'x^3-3x+2 singular');
ok(EC.validateCurve(2,3,100) !== null, 'non-prime');
ok(EC.validateCurve(2.5,3,97) !== null, 'non-integer');
for (let p of [5,7,11,13,17,19,23]) for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) {
  const sing = (4*a**3 + 27*b**2) % p === 0;
  ok((EC.validateCurve(a,b,p) !== null) === sing, `singular check ${a},${b},${p}`);
}

console.log(`All good: ${checks} checks passed.`);
