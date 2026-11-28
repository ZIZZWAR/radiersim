import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildGeometry, DEMO_SPEC, DEMO_GEOMETRY } from "../src/geometry.js";
import {
  distributeTotal,
  distributionWeights,
  uniformLoads,
  loadResultants,
  PRESETS,
  mappedPreset,
} from "../src/loading.js";
import * as e from "../src/engine.js";
import { modelWarnings, validate } from "../src/validation.js";
const close = (a, b, t = 1e-9) =>
  assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const spec = (B, L, nx, ny) => ({
  B,
  L,
  nx,
  ny,
  mode: "regular",
  marginX0: B / 10,
  marginX1: B / 10,
  marginY0: L / 10,
  marginY1: L / 10,
  points: {},
  x: [],
  y: [],
});
const cases = [
  [15, 20, 3, 3, 9000],
  [20, 30, 4, 5, 25000],
  [10, 15, 3, 4, 12000],
  [30, 40, 6, 8, 60000],
];
for (const [B, L, nx, ny, N] of cases)
  test(`cas obligatoire ${B} × ${L}, ${nx} × ${ny}, N=${N} : surfaces, forces, superposition et résultats`, () => {
    const g = buildGeometry(B === 15 ? DEMO_SPEC : spec(B, L, nx, ny)),
      p = { ...e.DEFAULTS, geometry: g },
      loads = distributeTotal(N, distributionWeights("uniform", g), g);
    close(g.area, B * L);
    close(g.perimeter, 2 * (B + L));
    assert.equal(g.ids.length, nx * ny);
    assert.equal(g.interfaces.length, (nx - 1) * ny + (ny - 1) * nx);
    const cells = Object.values(g.cells);
    close(
      cells.reduce((a, c) => a + c.area, 0),
      B * L,
    );
    for (let i = 0; i < cells.length; i++)
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i],
          b = cells[j];
        assert.ok(
          Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) <= 1e-10 ||
            Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) <= 1e-10,
        );
      }
    const r = loadResultants(loads, true, g);
    close(r.total, N);
    close(r.Mx, 0);
    close(r.My, 0);
    close(r.xR, B / 2);
    close(r.yR, L / 2);
    for (const [x, y] of [
      [0, 0],
      [B / 2, L / 2],
      [B / 3, L / 4],
    ])
      close(
        e.calculateFlexibleSettlement(loads, x, y, p),
        1000 * e.rectSettlement(0, B, 0, L, x, y, N / (B * L), p),
      );
    const stats = e.sampleExtremes(loads, 0.6, p, true, 21);
    assert.ok(Number.isFinite(stats.max.s) && stats.max.s >= stats.min.s);
    assert.equal(stats.resolution, 21);
    assert.ok(stats.count >= 441);
    assert.deepEqual(validate(p, loads, 0.6), []);
  });
test("compatibilité complète avec les sorties scientifiques de phase 2", () => {
  const reference = JSON.parse(
    readFileSync(new URL("fixtures/phase-2-engine.json", import.meta.url)),
  );
  const p = { ...e.DEFAULTS, geometry: buildGeometry(DEMO_SPEC) };
  for (const c of reference.cases) {
    const loads = PRESETS[c.name].loads,
      d = c.d === "rigid" ? Infinity : c.d,
      r = e.rigidResponse(loads, p);
    for (const k of [
      "Kz",
      "Krx",
      "Kry",
      "G",
      "total",
      "Mx",
      "My",
      "ex",
      "ey",
      "s0",
      "thetaX",
      "thetaY",
    ])
      close(r[k], c.response[k]);
    for (const pt of c.points)
      close(e.calculateRealSettlement(loads, pt.x, pt.y, d, p), pt.s);
    const rows = e.computeInterfaceShearRows(loads, d, p);
    for (const old of c.rows) {
      const row = rows.find((r) => r.id === old.id);
      for (const k of [
        "area",
        "dq",
        "dsTot",
        "dsCurv",
        "beta",
        "Ved",
        "V_rdc",
        "ratio",
      ].filter((k) => k in old))
        close(row[k], old[k]);
    }
  }
});
test("axes non uniformes, points déplacés et rejet des géométries incohérentes", () => {
  const custom = {
    ...spec(20, 30, 4, 5),
    mode: "custom",
    x: [1, 4, 11, 19],
    y: [2, 5, 13, 20, 28],
  };
  const g = buildGeometry(custom);
  close(g.area, 600);
  const moved = buildGeometry({ ...custom, points: { A1: { x: 1.5, y: 27 } } });
  assert.equal(moved.cells.A1.cx, 1.5);
  close(moved.cells.A1.area, g.cells.A1.area);
  assert.notEqual(moved.interfaces[0].L_span, g.interfaces[0].L_span);
  for (const change of [
    (s) => (s.x = [1, 4, 4, 19]),
    (s) => (s.x = [-1, 4, 11, 19]),
    (s) => (s.points = { A1: { x: 19, y: 27 } }),
    (s) => (s.B = 0),
    (s) => (s.nx = 17),
  ]) {
    const s = structuredClone(custom);
    change(s);
    assert.throws(() => buildGeometry(s));
  }
  assert.equal(buildGeometry(spec(10, 20, 1, 1)).interfaces.length, 0);
});
test("normalisation : total élevé, coefficients, excentrement et cas nul", () => {
  const g = buildGeometry(spec(30, 40, 6, 8));
  for (const mode of [
    "uniform",
    "symmetric",
    "asymmetric",
    "eccentric",
    "custom",
  ]) {
    const coefficients = Object.fromEntries(g.ids.map((id, i) => [id, i + 1]));
    const loads = distributeTotal(
      600000,
      distributionWeights(mode, g, coefficients),
      g,
    );
    close(loadResultants(loads, mode === "uniform", g).total, 600000);
  }
  const ex = loadResultants(
    distributeTotal(50000, distributionWeights("eccentric", g), g),
    false,
    g,
  );
  assert.ok(ex.My > 0 && ex.ex > 0);
  close(ex.total * ex.ex, ex.My);
  close(-ex.total * ex.ey, ex.Mx);
  assert.throws(() =>
    distributeTotal(1, Object.fromEntries(g.ids.map((id) => [id, 0])), g),
  );
  assert.throws(() =>
    distributeTotal(-1, distributionWeights("uniform", g), g),
  );
  close(
    loadResultants(
      distributeTotal(0, distributionWeights("uniform", g), g),
      true,
      g,
    ).total,
    0,
  );
  for (const name of Object.keys(PRESETS)) {
    const mapped = mappedPreset(name, g);
    close(
      Object.values(mapped).reduce((a, b) => a + b, 0),
      Object.values(PRESETS[name].loads).reduce((a, b) => a + b, 0),
    );
  }
});
test("transposition B > L : impédances, rotations et champs de tassement covariants", () => {
  const a = buildGeometry(spec(12, 28, 3, 4));
  const b = buildGeometry({
    ...spec(28, 12, 4, 3),
    mode: "custom",
    x: a.y,
    y: a.x,
  });
  const loads = distributeTotal(25000, distributionWeights("eccentric", a), a),
    transposed = {};
  for (const id of a.ids) {
    const c = a.cells[id],
      other = b.ids.find(
        (k) =>
          Math.abs(b.cells[k].cx - c.cy) < 1e-8 &&
          Math.abs(b.cells[k].cy - c.cx) < 1e-8,
      );
    transposed[other] = loads[id];
  }
  const p = { ...e.DEFAULTS, geometry: a },
    q = { ...e.DEFAULTS, geometry: b },
    ka = e.staticImpedances(p),
    kb = e.staticImpedances(q);
  close(ka.Kz, kb.Kz);
  close(ka.Krx, kb.Kry);
  close(ka.Kry, kb.Krx);
  close(e.getKrs(0.8, p), e.getKrs(0.8, q));
  for (const d of [0, 0.6, Infinity])
    close(
      e.calculateRealSettlement(loads, 4, 11, d, p),
      e.calculateRealSettlement(transposed, 11, 4, d, q),
    );
});
test("cohérence dimensionnelle : changement d’échelle géométrique et pression constante", () => {
  const a = buildGeometry(spec(10, 18, 3, 4)),
    b = buildGeometry(spec(20, 36, 3, 4)),
    p = { ...e.DEFAULTS, geometry: a },
    q = { ...e.DEFAULTS, H: 40, geometry: b };
  close(e.staticImpedances(q).Kz, 2 * e.staticImpedances(p).Kz);
  close(e.staticImpedances(q).Krx, 8 * e.staticImpedances(p).Krx);
  close(e.getKrs(1.2, q), e.getKrs(0.6, p));
  for (const d of [0, 0.6, Infinity])
    close(
      e.calculateRealSettlement(uniformLoads(50, b), 6, 14, d * 2, q, true),
      2 * e.calculateRealSettlement(uniformLoads(50, a), 3, 7, d, p, true),
    );
});
test("linéarité, symétrie, limites, carré et avertissements d’extrapolation", () => {
  for (const s of [
    spec(20, 20, 4, 4),
    spec(5, 100, 2, 8),
    spec(30, 40, 6, 8),
  ]) {
    const g = buildGeometry(s),
      p = { ...e.DEFAULTS, geometry: g },
      loads = uniformLoads(40, g),
      double = uniformLoads(80, g),
      x = g.B * 0.3,
      y = g.L * 0.4;
    for (const d of [0, 0.6, Infinity]) {
      close(
        e.calculateRealSettlement(double, x, y, d, p, true),
        2 * e.calculateRealSettlement(loads, x, y, d, p, true),
      );
      close(
        e.calculateRealSettlement(loads, x, y, d, p, true),
        e.calculateRealSettlement(loads, g.B - x, g.L - y, d, p, true),
      );
    }
    close(
      e.calculateRealSettlement(loads, x, y, 0, p, true),
      e.calculateFlexibleSettlement(loads, x, y, p),
    );
    close(
      e.calculateRealSettlement(loads, x, y, Infinity, p, true),
      e.getRigidSettlement(loads, x, y, p, true),
    );
    if (s.L === 100)
      assert.ok(
        modelWarnings(p, loads, "S3", true).some((w) => w.includes("allongé")),
      );
  }
});
test("moments de points et de surfaces : différence déclarée, forces conservées", () => {
  const g = buildGeometry({
      ...spec(20, 30, 4, 5),
      mode: "custom",
      x: [1, 4, 11, 19],
      y: [2, 5, 13, 20, 28],
    }),
    loads = distributeTotal(25000, distributionWeights("eccentric", g), g);
  const a = loadResultants(loads, false, g),
    b = loadResultants(loads, true, g);
  close(a.total, b.total);
  assert.ok(Math.abs(a.Mx - b.Mx) > 1 || Math.abs(a.My - b.My) > 1);
});
