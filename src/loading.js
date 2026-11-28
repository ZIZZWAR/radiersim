import { CELLS, DEMO_GEOMETRY } from "./geometry.js";
export const PRESETS = {
  "Modèle A": {
    name: "Modèle A (Noyau central symétrique)",
    loads: {
      A1: 750,
      B1: 1000,
      C1: 750,
      A2: 1000,
      B2: 2000,
      C2: 1000,
      A3: 750,
      B3: 1000,
      C3: 750,
    },
  },
  "Modèle B": {
    name: "Modèle B (Côté lourd axe A)",
    loads: {
      A1: 1200,
      B1: 1000,
      C1: 600,
      A2: 1500,
      B2: 1200,
      C2: 700,
      A3: 1200,
      B3: 1000,
      C3: 600,
    },
  },
  "Modèle C": {
    name: "Modèle C (Excentré, scénario historique — sans vérification sismique)",
    loads: {
      A1: 3080,
      B1: 1480,
      C1: 80,
      A2: 2200,
      B2: 900,
      C2: 0,
      A3: 1420,
      B3: 520,
      C3: 0,
    },
  },
};

export const IDS = Object.keys(CELLS);
export function uniformLoads(q, g = DEMO_GEOMETRY) {
  return Object.fromEntries(g.ids.map((id) => [id, q * g.cells[id].area]));
}
export function symmetricLoads(loads, id, value) {
  const result = { ...loads };
  const col = id[0],
    row = id[1];
  for (const c of new Set([col, { A: "C", B: "B", C: "A" }[col]]))
    for (const r of new Set([row, { 1: "3", 2: "2", 3: "1" }[row]]))
      result[c + r] = value;
  return result;
}
// z upward, vertical forces downward: Mx=-ΣP·dy, My=ΣP·dx.
export function loadResultants(loads, uniform = false, g = DEMO_GEOMETRY) {
  let total = 0,
    Mx = 0,
    My = 0;
  const pressures = {};
  for (const id of g.ids) {
    const c = g.cells[id],
      P = loads[id];
    const x = uniform ? (c.x0 + c.x1) / 2 : c.cx,
      y = uniform ? (c.y0 + c.y1) / 2 : c.cy;
    total += P;
    Mx -= P * (y - g.L / 2);
    My += P * (x - g.B / 2);
    pressures[id] = P / c.area;
  }
  const ex = total ? My / total : 0,
    ey = total ? -Mx / total : 0;
  return {
    total,
    Mx,
    My,
    ex,
    ey,
    xR: g.B / 2 + ex,
    yR: g.L / 2 + ey,
    pressures,
  };
}

/** Normalized positive coefficients conserve N; zero N still requires a valid distribution. */
export function distributeTotal(total, weights, g = DEMO_GEOMETRY) {
  if (!Number.isFinite(total) || total < 0 || total > 1e12)
    throw Error(
      "Charge totale N : nombre positif ou nul, jusqu’à 10¹² kN (borne numérique, pas une capacité admissible).",
    );
  const values = g.ids.map((id) => Number(weights[id]));
  if (
    values.some((v) => !Number.isFinite(v) || v < 0) ||
    !values.some((v) => v > 0)
  )
    throw Error(
      "Coefficients : valeurs positives ou nulles et somme strictement positive.",
    );
  const sum = values.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(sum)) throw Error("Somme des coefficients trop élevée.");
  return Object.fromEntries(
    g.ids.map((id, i) => [id, (total * values[i]) / sum]),
  );
}
export function distributionWeights(kind, g, custom = {}, eccentricity = 1) {
  return Object.fromEntries(
    g.ids.map((id) => {
      const c = g.cells[id],
        x = (c.x0 + c.x1) / 2 / g.B,
        y = (c.y0 + c.y1) / 2 / g.L;
      const value =
        kind === "uniform"
          ? c.area
          : kind === "symmetric"
            ? 1 + 4 * (1 - Math.abs(2 * x - 1)) * (1 - Math.abs(2 * y - 1))
            : kind === "asymmetric"
              ? c.area * (0.25 + 1.5 * x)
              : kind === "eccentric"
                ? c.area * Math.exp(eccentricity * (2 * x - 1))
                : Number(custom[id]);
      return [id, value];
    }),
  );
}
// Explicit mapping of the nine example coefficients by bilinear interpolation on normalized grid indices.
export function mappedPreset(key, g) {
  if (g.isDemo) return { ...PRESETS[key].loads };
  const source = PRESETS[key].loads,
    cols = ["A", "B", "C"];
  const sample = (u, v) => {
    const xx = u * 2,
      yy = v * 2,
      i = Math.min(1, Math.floor(xx)),
      j = Math.min(1, Math.floor(yy)),
      a = xx - i,
      b = yy - j;
    return (
      (1 - a) * (1 - b) * source[cols[i] + (j + 1)] +
      a * (1 - b) * source[cols[i + 1] + (j + 1)] +
      (1 - a) * b * source[cols[i] + (j + 2)] +
      a * b * source[cols[i + 1] + (j + 2)]
    );
  };
  const weights = Object.fromEntries(
    g.ids.map((id) => {
      const c = g.cells[id];
      return [
        id,
        sample(
          g.nx === 1 ? 0.5 : c.col / (g.nx - 1),
          g.ny === 1 ? 0.5 : c.row / (g.ny - 1),
        ),
      ];
    }),
  );
  return distributeTotal(
    Object.values(source).reduce((a, b) => a + b, 0),
    weights,
    g,
  );
}
export function mirrorLoads(loads, id, value, g) {
  const c = g.cells[id],
    out = { ...loads };
  for (const k of g.ids) {
    const a = g.cells[k];
    if (
      [c.col, g.nx - 1 - c.col].includes(a.col) &&
      [c.row, g.ny - 1 - c.row].includes(a.row)
    )
      out[k] = value;
  }
  return out;
}
