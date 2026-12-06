# Elliptic curves and the quantum cliff

An interactive, self-contained explainer of elliptic curve cryptography (ECC) and why a large quantum computer running Shor's algorithm breaks it. Written for a general and security-practitioner audience.

**Live:** https://ajith-at.github.io/elliptic-curve-viz/

## What it covers

1. **The curve** `y² = x³ + ax + b` over a small prime field (presets or your own a, b, p; singular curves are rejected), shown beside the real-number curve. A panel shows real 256-bit scale (P-256 and secp256k1) with a live BigInt computation.
2. **Point addition** by the chord and tangent rule, worked through step by step with modular arithmetic, including the point at infinity.
3. **Scalar multiplication** by double-and-add, animated with play, pause and step controls. The base point G, private key k, and public key Q = kG are highlighted.
4. **The discrete logarithm problem:** easy forward, hard reverse, with an interactive brute-force attack and a scaling comparison.
5. **Classical security:** Pollard's rho (~2¹²⁸ for a 256-bit curve), NIST SP 800-57 equivalence with RSA-3072, and an intuitive time scale.
6. **Shor's algorithm:** period finding visualised, published resource estimates (labelled as estimates), the "cliff" chart, Grover vs Shor, and harvest-now-decrypt-later.
7. **Post-quantum contrast:** ML-KEM and ML-DSA (lattice-based), a 2-D good-basis versus bad-basis demo, and a key and signature size comparison.
8. **Key terms explained:** a glossary of the core systems, how they relate, the quantum break, the post-quantum replacements, and a summary relationship map.

## Run it locally

No build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000   # then visit http://localhost:8000
```

## Tests

Requires Node 18 or later.

```sh
npm test
```

The tests check the finite-field arithmetic (closure, identity, inverses, commutativity, associativity, Hasse bound), compare double-and-add with repeated addition and brute-force discrete logs, confirm n·G = O, and verify the P-256 and secp256k1 parameters with BigInt (G on curve, n·G = O, a known 2G vector).

## Notes

- Educational only. The toy curves are trivially breakable, and the 256-bit code is not constant-time. Never use any of it for real keys.
- Everything runs in the browser. There are no external requests, trackers or libraries.
- Figures from the literature (NIST SP 800-57, FIPS 203/204, Roetteler et al. 2017) are cited on the page. Quantum thresholds on the chart are illustrative.

## Licence

MIT. See `LICENSE`.
