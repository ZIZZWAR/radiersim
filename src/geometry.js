/** Rectangular Cartesian tributary cells. X increases right, row 1 is at the top. */
export const DEMO_SPEC = {
  B: 15,
  L: 20,
  nx: 3,
  ny: 3,
  mode: "custom",
  marginX0: 2.5,
  marginX1: 2.5,
  marginY0: 2.5,
  marginY1: 2.5,
  x: [2.5, 7.5, 12.5],
  y: [2.5, 10, 17.5],
  points: {},
};
export function axisLabel(index) {
  let label = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    label = String.fromCharCode(65 + ((n - 1) % 26)) + label;
  return label;
}
export function regularAxis(length, count, start, end) {
  return Array.from({ length: count }, (_, i) =>
    count === 1
      ? (start + length - end) / 2
      : start + (i * (length - start - end)) / (count - 1),
  );
}
export function buildGeometry(spec) {
  const B = Number(spec.B),
    L = Number(spec.L),
    nx = Number(spec.nx),
    ny = Number(spec.ny);
  if (
    !Number.isFinite(B) ||
    !Number.isFinite(L) ||
    B < 0.1 ||
    L < 0.1 ||
    B > 1000 ||
    L > 1000
  )
    throw Error(
      "Dimensions B et L : saisir entre 0,1 et 1 000 m (bornes numériques).",
    );
  if (
    !Number.isInteger(nx) ||
    !Number.isInteger(ny) ||
    nx < 1 ||
    ny < 1 ||
    nx > 16 ||
    ny > 16
  )
    throw Error(
      "Maillage : 1 à 16 axes par direction (256 cellules maximum pour le calcul interactif).",
    );
  const x =
    spec.mode === "regular"
      ? regularAxis(B, nx, Number(spec.marginX0), Number(spec.marginX1))
      : spec.x.map((v) => (v === "" ? NaN : Number(v)));
  const y =
    spec.mode === "regular"
      ? regularAxis(L, ny, Number(spec.marginY0), Number(spec.marginY1))
      : spec.y.map((v) => (v === "" ? NaN : Number(v)));
  for (const [a, n, length, label] of [
    [x, nx, B, "X"],
    [y, ny, L, "Y"],
  ]) {
    if (
      a.length !== n ||
      a.some(
        (v, i) =>
          !Number.isFinite(v) ||
          v < 0 ||
          v > length ||
          (i > 0 && v - a[i - 1] < 1e-5),
      )
    )
      throw Error(
        `Axes ${label} : coordonnées strictement croissantes entre 0 et ${length} m ; vérifier espacements et retraits.`,
      );
  }
  if (
    spec.mode === "regular" &&
    (Number(spec.marginX0) + Number(spec.marginX1) > B ||
      Number(spec.marginY0) + Number(spec.marginY1) > L)
  )
    throw Error("La somme des retraits dépasse la dimension du radier.");
  if (
    spec.mode === "regular" &&
    [spec.marginX0, spec.marginX1, spec.marginY0, spec.marginY1].some(
      (v) => v === "" || !Number.isFinite(Number(v)) || Number(v) < 0,
    )
  )
    throw Error(
      "Les retraits aux quatre bords doivent être renseignés et positifs ou nuls.",
    );
  const bounds = (a, l) => [0, ...a.slice(1).map((v, i) => (a[i] + v) / 2), l];
  const xb = bounds(x, B),
    yb = bounds(y, L),
    cells = {},
    interfaces = [];
  for (let row = 0; row < ny; row++)
    for (let col = 0; col < nx; col++) {
      const j = ny - 1 - row,
        id = axisLabel(col) + (row + 1),
        x0 = xb[col],
        x1 = xb[col + 1],
        y0 = yb[j],
        y1 = yb[j + 1];
      const override = spec.points?.[id];
      const cx = override ? Number(override.x) : x[col],
        cy = override ? Number(override.y) : y[j];
      if (
        override &&
        (override.x === "" ||
          override.y === "" ||
          !Number.isFinite(cx) ||
          !Number.isFinite(cy) ||
          cx < x0 ||
          cx > x1 ||
          cy < y0 ||
          cy > y1)
      )
        throw Error(
          `Point ${id} : rester dans sa cellule tributaire (${x0} ≤ X ≤ ${x1}, ${y0} ≤ Y ≤ ${y1}).`,
        );
      cells[id] = {
        x0,
        x1,
        y0,
        y1,
        area: (x1 - x0) * (y1 - y0),
        cx,
        cy,
        tx: (x0 + x1) / 2,
        ty: (y0 + y1) / 2,
        col,
        row,
      };
    }
  const ids = Object.keys(cells);
  for (const id of ids) {
    const c = cells[id];
    for (const [other, ori] of [
      [c.col + 1 < nx ? axisLabel(c.col + 1) + (c.row + 1) : null, "V"],
      [c.row + 1 < ny ? axisLabel(c.col) + (c.row + 2) : null, "H"],
    ]) {
      if (!other) continue;
      const o = cells[other];
      // Reference-compatible distance between neighboring application points.
      const L_span = Math.hypot(o.cx - c.cx, o.cy - c.cy);
      if (L_span < 1e-5)
        throw Error(
          "Deux points voisins sont confondus : déplacer les points pour définir une portée non nulle.",
        );
      interfaces.push({
        c1: id,
        c2: other,
        L_int: ori === "V" ? c.y1 - c.y0 : c.x1 - c.x0,
        L_span,
        ori,
        x1: ori === "V" ? c.x1 : c.x0,
        y1: c.y0,
        x2: c.x1,
        y2: ori === "V" ? c.y1 : c.y0,
      });
    }
  }
  const area = ids.reduce((s, id) => s + cells[id].area, 0);
  if (Math.abs(area - B * L) > 1e-9 * B * L)
    throw Error(
      "La somme des surfaces tributaires ne conserve pas la surface du radier.",
    );
  return {
    B,
    L,
    nx,
    ny,
    x,
    y,
    cells,
    ids,
    interfaces,
    area,
    perimeter: 2 * (B + L),
    center: { x: B / 2, y: L / 2 },
    isDemo:
      B === 15 &&
      L === 20 &&
      nx === 3 &&
      ny === 3 &&
      x.every((v, i) => v === DEMO_SPEC.x[i]) &&
      y.every((v, i) => v === DEMO_SPEC.y[i]) &&
      !Object.keys(spec.points || {}).length,
  };
}
export const DEMO_GEOMETRY = buildGeometry(DEMO_SPEC);
// Compatibility exports for historical tests and callers; calculations use p.geometry when provided.
export const B = DEMO_GEOMETRY.B,
  L = DEMO_GEOMETRY.L,
  CELLS = DEMO_GEOMETRY.cells,
  INTERFACES_12 = DEMO_GEOMETRY.interfaces;
export const geometryOf = (p) => p?.geometry || DEMO_GEOMETRY;
