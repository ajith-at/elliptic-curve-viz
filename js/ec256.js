/* Real-world scale: P-256 and secp256k1 arithmetic using BigInt.
   Educational only: affine coordinates, not constant-time, never use for real keys. */
(function (root) {
  'use strict';
  const H = (s) => BigInt('0x' + s.replace(/\s+/g, ''));

  const CURVES = {
    'P-256': {
      name: 'NIST P-256 (secp256r1)',
      p: (1n << 256n) - (1n << 224n) + (1n << 192n) + (1n << 96n) - 1n,
      a: null, // set below: p - 3
      b: H('5AC635D8 AA3A93E7 B3EBBD55 769886BC 651D06B0 CC53B0F6 3BCE3C3E 27D2604B'),
      n: H('FFFFFFFF 00000000 FFFFFFFF FFFFFFFF BCE6FAAD A7179E84 F3B9CAC2 FC632551'),
      G: [H('6B17D1F2 E12C4247 F8BCE6E5 63A440F2 77037D81 2DEB33A0 F4A13945 D898C296'),
          H('4FE342E2 FE1A7F9B 8EE7EB4A 7C0F9E16 2BCE3357 6B315ECE CBB64068 37BF51F5')]
    },
    'secp256k1': {
      name: 'secp256k1 (Bitcoin, Ethereum)',
      p: (1n << 256n) - (1n << 32n) - 977n,
      a: 0n,
      b: 7n,
      n: H('FFFFFFFF FFFFFFFF FFFFFFFF FFFFFFFE BAAEDCE6 AF48A03B BFD25E8C D0364141'),
      G: [H('79BE667E F9DCBBAC 55A06295 CE870B07 029BFCDB 2DCE28D9 59F2815B 16F81798'),
          H('483ADA77 26A3C465 5DA4FBFC 0E1108A8 FD17B448 A6855419 9C47D08F FB10D4B8')]
    }
  };
  CURVES['P-256'].a = CURVES['P-256'].p - 3n;

  const mod = (n, p) => { const r = n % p; return r >= 0n ? r : r + p; };
  function inv(a, p) {
    let [r0, r1] = [p, mod(a, p)], [t0, t1] = [0n, 1n];
    while (r1 !== 0n) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; }
    return mod(t0, p);
  }

  function make(c) {
    const { p, a } = c;
    function add(P, Q) {
      if (P === null) return Q;
      if (Q === null) return P;
      const [x1, y1] = P, [x2, y2] = Q;
      if (x1 === x2 && mod(y1 + y2, p) === 0n) return null;
      const l = (x1 === x2)
        ? mod((3n * x1 * x1 + a) * inv(2n * y1, p), p)
        : mod((y2 - y1) * inv(x2 - x1, p), p);
      const x3 = mod(l * l - x1 - x2, p);
      return [x3, mod(l * (x1 - x3) - y1, p)];
    }
    function mul(k, P) {
      let R = null, doublings = 0, additions = 0;
      for (const bit of k.toString(2)) {
        R = add(R, R); doublings++;
        if (bit === '1') { R = add(R, P); additions++; }
      }
      return { R, doublings, additions };
    }
    const onCurve = (P) => P === null || mod(P[1] * P[1], p) === mod(P[0] ** 3n + a * P[0] + c.b, p);
    return { add, mul, onCurve };
  }

  function randomScalar(n) {
    const bytes = new Uint8Array(40);
    (root.crypto || require('crypto').webcrypto).getRandomValues(bytes);
    let v = 0n; for (const b of bytes) v = (v << 8n) | BigInt(b);
    return (v % (n - 1n)) + 1n;
  }

  const api = { CURVES, make, randomScalar, inv, mod };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EC256 = api;
})(typeof window !== 'undefined' ? window : globalThis);
