import { geometryOf } from "./geometry.js";
import { loadResultants } from "./loading.js";

export const DEFAULTS = Object.freeze({
  Es: 10,
  nu: 0.35,
  H: 20,
  Eb: 32164,
  nub: 0.2,
  alpha: 1.5,
});

// Corner compliance (m/kPa). E in kPa, dimensions in m.
// Steinbrenner finite-depth approximation; corrected sqrt(m²+n²) in A0.
export function steinbrennerCorner(b, l, h, e, nu) {
  if (b <= 1e-10 || l <= 1e-10 || h === 0) return 0;
  const m = l / b,
    n = h / b,
    r = Math.hypot(m, 1),
    rn = Math.hypot(m, n, 1);
  const A0 = m * Math.log(((1 + r) * Math.hypot(m, n)) / (m * (1 + rn)));
  const A1 = Math.log(((m + r) * Math.hypot(1, n)) / (m + rn));
  const F1 = (A0 + A1) / Math.PI;
  const F2 = (n / (2 * Math.PI)) * Math.atan2(m, n * rn);
  return (b / e) * (1 - nu * nu) * (F1 + ((1 - 2 * nu) / (1 - nu)) * F2);
}
export function cornerF(x, y, p) {
  if (Math.abs(x) < 1e-10 || Math.abs(y) < 1e-10) return 0;
  return (
    Math.sign(x * y) *
    steinbrennerCorner(
      Math.min(Math.abs(x), Math.abs(y)),
      Math.max(Math.abs(x), Math.abs(y)),
      p.H,
      p.Es * 1000,
      p.nu,
    )
  );
}
export function rectSettlement(x0, x1, y0, y1, x, y, q, p) {
  return (
    q *
    (cornerF(x1 - x, y1 - y, p) -
      cornerF(x0 - x, y1 - y, p) -
      cornerF(x1 - x, y0 - y, p) +
      cornerF(x0 - x, y0 - y, p))
  );
}
export function calculateFlexibleSettlement(loads, x, y, p) {
  return (
    1000 *
    Object.entries(geometryOf(p).cells).reduce(
      (s, [id, c]) =>
        s + rectSettlement(c.x0, c.x1, c.y0, c.y1, x, y, loads[id] / c.area, p),
      0,
    )
  );
}
// Gazetas (1991), as tabulated by NIST GCR 12-917-21 table 2-2a.
// Surface foundation, homogeneous elastic half-space; b,l are HALF dimensions.
// NIST's long x axis is mapped to this application's long y axis.
export function staticImpedances(p) {
  const { B, L } = geometryOf(p);
  const G = (p.Es * 1000) / (2 * (1 + p.nu)),
    b = Math.min(B, L) / 2,
    l = Math.max(B, L) / 2;
  const Ix = (B * L ** 3) / 12,
    Iy = (L * B ** 3) / 12;
  return {
    G,
    Kz: ((2 * G * l) / (1 - p.nu)) * (0.73 + 1.54 * (b / l) ** 0.75),
    Krx:
      (G / (1 - p.nu)) *
      Ix ** 0.75 *
      (L >= B ? 3 * (l / b) ** 0.15 : (l / b) ** 0.25 * (2.4 + (0.5 * b) / l)),
    Kry:
      (G / (1 - p.nu)) *
      Iy ** 0.75 *
      (L >= B ? (l / b) ** 0.25 * (2.4 + (0.5 * b) / l) : 3 * (l / b) ** 0.15),
  };
}
export function rigidResponse(loads, p, uniform = false) {
  const r = loadResultants(loads, uniform, geometryOf(p)),
    k = staticImpedances(p);
  return {
    ...k,
    ...r,
    s0: (1000 * r.total) / k.Kz,
    thetaX: -r.Mx / k.Krx,
    thetaY: r.My / k.Kry,
  };
}
export function getRigidSettlement(loads, x, y, p, uniform = false) {
  const r = rigidResponse(loads, p, uniform),
    { B, L } = geometryOf(p);
  return r.s0 + 1000 * (r.thetaY * (x - B / 2) + r.thetaX * (y - L / 2));
}
export function getKrs(d, p) {
  const g = geometryOf(p),
    B = Math.min(g.B, g.L),
    L = Math.max(g.B, g.L);
  return d <= 0
    ? 0
    : ((5.57 * (p.Eb * (1 - p.nu ** 2))) / (p.Es * (1 - p.nub ** 2))) *
        Math.sqrt(B / L) *
        (d / L) ** 3;
}
// Inherited exploratory interpolation. alpha is NOT a verified H&R coefficient.
export function getAttenuationFactor(d, p) {
  return d === Infinity ? 0 : 1 / (1 + p.alpha * getKrs(d, p));
}
export function calculateRealSettlement(loads, x, y, d, p, uniform = false) {
  if (d === 0) return calculateFlexibleSettlement(loads, x, y, p);
  const sr = getRigidSettlement(loads, x, y, p, uniform);
  if (d === Infinity) return sr;
  return (
    sr +
    (calculateFlexibleSettlement(loads, x, y, p) - sr) *
      getAttenuationFactor(d, p)
  );
}
export function ec2ShearCapacity(d) {
  if (d === 0 || d === Infinity) return { v_rdc: 0, V_rdc: 0 };
  const de = 0.9 * d,
    k = Math.min(2, 1 + Math.sqrt(0.2 / de));
  const v = Math.max(
    0.12 * k * Math.cbrt(100 * 0.005 * 25),
    0.035 * k ** 1.5 * Math.sqrt(25),
  );
  return { v_rdc: v, V_rdc: v * 1000 * de };
}
// Inherited strip proxy, NOT an equilibrium plate analysis or EC2 design check.
export function computeInterfaceShearRows(loads, d, p, uniform = false) {
  const cap = ec2ShearCapacity(d),
    limit = d === 0 || d === Infinity;
  const EI = limit ? 0 : (0.5 * p.Eb * 1000 * d ** 3) / (12 * (1 - p.nub ** 2));
  const g = geometryOf(p);
  return g.interfaces
    .map((i) => {
      const c1 = g.cells[i.c1],
        c2 = g.cells[i.c2];
      const s1 = calculateRealSettlement(loads, c1.cx, c1.cy, d, p, uniform),
        s2 = calculateRealSettlement(loads, c2.cx, c2.cy, d, p, uniform);
      const sr1 = getRigidSettlement(loads, c1.cx, c1.cy, p, uniform),
        sr2 = getRigidSettlement(loads, c2.cx, c2.cy, p, uniform);
      const dsTot = Math.abs(s1 - s2),
        dsCurv = Math.abs(s1 - sr1 - (s2 - sr2));
      const Ved = limit ? 0 : (((12 * EI) / i.L_span ** 3) * dsCurv) / 1000;
      return {
        ...i,
        id: `${i.c1}|${i.c2}`,
        dq: Math.abs(loads[i.c1] / c1.area - loads[i.c2] / c2.area),
        dsTot,
        dsCurv,
        beta: dsTot / (i.L_span * 1000),
        Ved,
        ...cap,
        ratio: cap.V_rdc ? Ved / cap.V_rdc : 0,
        applicable: !limit,
      };
    })
    .sort((a, b) => b.ratio - a.ratio);
}

/** Cache the geometry, impedance and thickness-dependent factors for spatial sampling. */
export function settlementEvaluator(loads, d, p, uniform = false) {
  const g = geometryOf(p),
    r = rigidResponse(loads, p, uniform),
    eta = getAttenuationFactor(d, p);
  const flexible = (x, y) => calculateFlexibleSettlement(loads, x, y, p);
  const rigid = (x, y) =>
    r.s0 + 1000 * (r.thetaY * (x - g.B / 2) + r.thetaX * (y - g.L / 2));
  return (x, y) =>
    d === 0
      ? flexible(x, y)
      : d === Infinity
        ? rigid(x, y)
        : rigid(x, y) + (flexible(x, y) - rigid(x, y)) * eta;
}
export function sampleExtremes(loads, d, p, uniform = false, resolution = 21) {
  if (![11, 21, 41].includes(resolution))
    throw Error("Résolution : 11, 21 ou 41 points par axe.");
  const g = geometryOf(p),
    evaluate = settlementEvaluator(loads, d, p, uniform),
    samples = [];
  for (let j = 0; j < resolution; j++)
    for (let i = 0; i < resolution; i++) {
      const x = (g.B * i) / (resolution - 1),
        y = (g.L * j) / (resolution - 1);
      samples.push({ x, y, s: evaluate(x, y) });
    }
  for (const c of Object.values(g.cells))
    for (const [x, y] of [
      [c.cx, c.cy],
      [c.tx, c.ty],
    ])
      samples.push({ x, y, s: evaluate(x, y) });
  const min = samples.reduce((a, b) => (a.s < b.s ? a : b)),
    max = samples.reduce((a, b) => (a.s > b.s ? a : b));
  const rows = computeInterfaceShearRows(loads, d, p, uniform);
  return {
    min,
    max,
    differential: max.s - min.s,
    maxBeta: Math.max(0, ...rows.map((r) => r.beta)),
    resolution,
    count: samples.length,
    dx: g.B / (resolution - 1),
    dy: g.L / (resolution - 1),
  };
}
