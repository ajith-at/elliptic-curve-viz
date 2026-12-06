'use strict';
const assert = require('assert');
const E = require('../js/ec256.js');
let checks = 0;
for (const [name, c] of Object.entries(E.CURVES)) {
  const C = E.make(c);
  assert(C.onCurve(c.G), name + ' G on curve'); checks++;
  const r = C.mul(c.n, c.G);
  assert(r.R === null, name + ' n*G = infinity'); checks++;
  assert(C.mul(c.n - 1n, c.G).R !== null); checks++;
  // (n-1)G = -G
  const m = C.mul(c.n - 1n, c.G).R;
  assert(m[0] === c.G[0] && m[1] === E.mod(-c.G[1], c.p)); checks++;
  const k = E.randomScalar(c.n);
  const Q = C.mul(k, c.G).R;
  assert(C.onCurve(Q)); checks++;
  // linearity: (k+1)G = kG + G
  const Q2 = C.mul(k + 1n, c.G).R;
  const s = C.add(Q, c.G);
  assert(Q2[0] === s[0] && Q2[1] === s[1]); checks++;
  console.log(name, 'p has', c.p.toString().length, 'digits; n has', c.n.toString().length, 'digits; n ~ 2^' + (c.n.toString(2).length));
}
// known vector: 2G on P-256
const P = E.CURVES['P-256'], C = E.make(P);
const d = C.mul(2n, P.G).R;
assert(d[0] === BigInt('0x7CF27B188D034F7E8A52380304B51AC3C08969E277F21B35A60B48FC47669978')); checks++;
console.log('P-256 and secp256k1 OK:', checks, 'checks');
