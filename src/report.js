export const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export const format = (v, d = 3) =>
  Number.isFinite(v)
    ? (Object.is(v, -0) ? 0 : v).toLocaleString("fr-FR", {
        maximumFractionDigits: d,
      })
    : "—";

const e = escapeHTML;

// Typographic formatter for the LaTeX report: thin non-breaking space for thousands, typographic minus.
const fmtTex = (v, d = 3) => {
  if (!Number.isFinite(v)) return "—";
  const clean = Object.is(v, -0) ? 0 : v;
  const absStr = Math.abs(clean)
    .toLocaleString("fr-FR", { maximumFractionDigits: d })
    .replace(/[\u00A0\s]/g, "\u202F");
  return clean < 0 ? "\u2212" + absStr : absStr;
};

// MathML construction helpers (all text escaped).
const mi = (s) => `<mi>${e(s)}</mi>`;
const mn = (v) => `<mn>${e(v)}</mn>`;
const mo = (op) => `<mo>${e(op)}</mo>`;
const mtext = (t) => `<mtext>${e(t)}</mtext>`;
const mrow = (...parts) => `<mrow>${parts.join("")}</mrow>`;
const msub = (base, sub) => `<msub>${base}${sub}</msub>`;
const msup = (base, sup) => `<msup>${base}${sup}</msup>`;
const mfrac = (num, den) => `<mfrac>${num}${den}</mfrac>`;
const msqrt = (inner) => `<msqrt>${inner}</msqrt>`;
const mun = (val, unit) =>
  mrow(mn(val), mtext("\u202F" + unit));
const mathBlock = (inner) => `<math display="block">${inner}</math>`;
const mathInline = (inner) => `<math display="inline">${inner}</math>`;

const eqBlock = (num, inner) =>
  `<div class="eq"><div class="eq-body">${mathBlock(inner)}</div><div class="eq-num">(${num})</div></div>`;

const appNumBlock = (mathHtml, resultHtml) =>
  `<div class="app-num"><span class="app-num-label">Application numérique\u00A0:</span> ${mathInline(mathHtml)} ${mo("=")} <span class="result-box">${resultHtml}</span></div>`;

function buildTable(tableNum, captionText, colWidths, headers, rows, extraClass = "") {
  const colgroup = `<colgroup>${colWidths.map((w) => `<col style="width:${w}" />`).join("")}</colgroup>`;
  const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
  const tbody = `<tbody>${rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => {
            if (cell && typeof cell === "object" && "html" in cell) {
              const cls = cell.cls ? ` class="${cell.cls}"` : "";
              return `<td${cls}>${cell.html}</td>`;
            }
            if (cell && typeof cell === "object" && "val" in cell) {
              const cls = cell.cls ? ` class="${cell.cls}"` : "";
              return `<td${cls}>${e(cell.val)}</td>`;
            }
            return `<td>${e(cell)}</td>`;
          })
          .join("")}</tr>`,
    )
    .join("")}</tbody>`;
  const clsAttr = extraClass ? ` class="${extraClass}"` : "";
  const cap = captionText
    ? `<caption><strong>Tableau ${tableNum}</strong>\u00A0: ${captionText}</caption>`
    : "";
  return `<table${clsAttr}>${cap}${colgroup}${thead}${tbody}</table>`;
}

function renderPlanFigureSvg(g, loads, figNum) {
  if (!g) return "";
  const maxW = 460,
    maxH = 260;
  const scale = Math.min(maxW / g.B, maxH / g.L);
  const w = g.B * scale,
    h = g.L * scale;
  const padL = 42,
    padT = 26,
    padR = 20,
    padB = 28;
  const vbW = w + padL + padR,
    vbH = h + padT + padB;
  const maxQ = Math.max(
    1e-9,
    ...g.ids.map((id) => {
      const P = Number(loads[id]);
      return Number.isFinite(P) ? P / g.cells[id].area : 0;
    }),
  );
  const sx = (x) => padL + x * scale;
  const sy = (y) => padT + (g.L - y) * scale;
  const cellsSvg = g.ids
    .map((id) => {
      const c = g.cells[id];
      const P = Number(loads[id]);
      const q = Number.isFinite(P) ? P / c.area : 0;
      const ratio = q / maxQ;
      const fill =
        ratio > 0.75
          ? "url(#hatch-dense)"
          : ratio > 0.35
            ? "url(#hatch-light)"
            : "#ffffff";
      const x0 = sx(c.x0),
        y1 = sy(c.y1),
        cw = (c.x1 - c.x0) * scale,
        ch = (c.y1 - c.y0) * scale;
      const cx = x0 + cw / 2,
        cy = y1 + ch / 2;
      const fs = Math.max(6.5, Math.min(9.5, Math.min(cw, ch) / 4.5));
      const pTxt = Number.isFinite(P) ? `${fmtTex(P, 1)} kN` : "—";
      return `<rect x="${x0.toFixed(1)}" y="${y1.toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" fill="${fill}" stroke="#000" stroke-width="0.6" />` +
        `<text x="${(x0 + 3).toFixed(1)}" y="${(y1 + fs + 2).toFixed(1)}" font-size="${fs.toFixed(1)}" font-weight="700" fill="#000">${e(id)}</text>` +
        `<text x="${cx.toFixed(1)}" y="${(cy + fs * 0.4).toFixed(1)}" text-anchor="middle" font-size="${fs.toFixed(1)}" fill="#000">${e(pTxt)}</text>`;
    })
    .join("");
  const outer = `<rect x="${padL}" y="${padT}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="none" stroke="#000" stroke-width="1.2" />`;
  const dimX = `<line x1="${padL}" y1="${padT - 10}" x2="${(padL + w).toFixed(1)}" y2="${padT - 10}" stroke="#000" stroke-width="0.7" />` +
    `<text x="${(padL + w / 2).toFixed(1)}" y="${padT - 14}" text-anchor="middle" font-size="9" fill="#000">B = ${e(fmtTex(g.B, 2))} m</text>`;
  const dimY = `<line x1="${padL - 12}" y1="${padT}" x2="${padL - 12}" y2="${(padT + h).toFixed(1)}" stroke="#000" stroke-width="0.7" />` +
    `<text x="${padL - 16}" y="${(padT + h / 2).toFixed(1)}" text-anchor="middle" font-size="9" fill="#000" transform="rotate(-90 ${padL - 16} ${(padT + h / 2).toFixed(1)})">L = ${e(fmtTex(g.L, 2))} m</text>`;
  return `<figure class="report-figure"><svg viewBox="0 0 ${vbW.toFixed(0)} ${vbH.toFixed(0)}" width="100%" style="max-width:${vbW.toFixed(0)}px;height:auto" role="img" aria-label="Plan du radier et maillage">` +
    `<defs><pattern id="hatch-light" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#b0b0b0" stroke-width="0.6" /></pattern>` +
    `<pattern id="hatch-dense" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="#777777" stroke-width="0.8" /></pattern></defs>` +
    `${cellsSvg}${outer}${dimX}${dimY}</svg><figcaption class="report-figcaption"><strong>Figure ${figNum}</strong>\u00A0: Plan du radier, maillage tributaire (${g.ids.length} mailles) et charges verticales appliquées.</figcaption></figure>`;
}

function renderProfileFigureSvg(points, figNum) {
  if (!points || points.length < 2) return "";
  const pts = points.map((pt, idx) => {
    const prev = idx === 0 ? pt : points[idx - 1];
    return {
      ...pt,
      dist: idx === 0 ? 0 : Math.hypot(pt.x - prev.x, pt.y - prev.y),
    };
  });
  let acc = 0;
  for (const pt of pts) {
    acc += pt.dist;
    pt.sCoord = acc;
  }
  const maxD = Math.max(1e-6, acc);
  const sVals = pts.map((p) => p.settlement).filter(Number.isFinite);
  if (sVals.length < 2) return "";
  const minS = Math.min(0, ...sVals),
    maxS = Math.max(1e-3, ...sVals) * 1.12;
  const W = 480,
    H = 210,
    pL = 52,
    pR = 20,
    pT = 22,
    pB = 34;
  const pw = W - pL - pR,
    ph = H - pT - pB;
  const sx = (d) => pL + (d / maxD) * pw;
  const sy = (s) => pT + ((s - minS) / (maxS - minS)) * ph; // s oriented downward
  let grid = "";
  for (let i = 0; i <= 4; i++) {
    const yy = pT + (i / 4) * ph;
    const val = minS + (i / 4) * (maxS - minS);
    grid += `<line x1="${pL}" y1="${yy.toFixed(1)}" x2="${W - pR}" y2="${yy.toFixed(1)}" stroke="#d9d9d9" stroke-width="0.6" />` +
      `<text x="${pL - 6}" y="${(yy + 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="#000">${e(fmtTex(val, 1))}</text>`;
  }
  const poly = pts
    .map((p) => `${sx(p.sCoord).toFixed(1)},${sy(p.settlement).toFixed(1)}`)
    .join(" ");
  const markers = pts
    .map((p, idx) => {
      const anchor =
        idx === 0 ? "start" : idx === pts.length - 1 ? "end" : "middle";
      const dx = idx === 0 ? 5 : idx === pts.length - 1 ? -5 : 0;
      return (
        `<circle cx="${sx(p.sCoord).toFixed(1)}" cy="${sy(p.settlement).toFixed(1)}" r="3" fill="#000" />` +
        `<text x="${(sx(p.sCoord) + dx).toFixed(1)}" y="${(sy(p.settlement) - 7).toFixed(1)}" text-anchor="${anchor}" font-size="8" fill="#000">${e(p.name)} (${e(fmtTex(p.settlement, 2))})</text>` +
        `<text x="${sx(p.sCoord).toFixed(1)}" y="${H - pB + 12}" text-anchor="middle" font-size="8" fill="#000">${e(fmtTex(p.sCoord, 1))} m</text>`
      );
    })
    .join("");
  const axes = `<rect x="${pL}" y="${pT}" width="${pw}" height="${ph}" fill="none" stroke="#000" stroke-width="0.9" />` +
    `<text x="${pL + pw / 2}" y="${H - 4}" text-anchor="middle" font-size="9" fill="#000">Abscisse curviligne le long de la coupe (m)</text>` +
    `<text x="14" y="${pT + ph / 2}" text-anchor="middle" font-size="9" fill="#000" transform="rotate(-90 14 ${pT + ph / 2})">Tassement s (mm)</text>`;
  return `<figure class="report-figure"><svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;height:auto" role="img" aria-label="Profil des tassements le long de la coupe">` +
    `${grid}<polyline points="${poly}" fill="none" stroke="#000" stroke-width="1.4" />${markers}${axes}</svg>` +
    `<figcaption class="report-figcaption"><strong>Figure ${figNum}</strong>\u00A0: Profil des tassements le long de la coupe d’observation (axe s orienté vers le bas).</figcaption></figure>`;
}

export function renderReport(ctx) {
  const {
      project,
      catalog,
      rps,
      response,
      rows,
      points,
      computed,
      geometry: g,
      extremes: stats,
    } = ctx,
    input = project.inputs;
  const soil = catalog.soils.find((s) => s.id === input.soilType),
    site = rps.classes.find((s) => s.id === input.siteClass);
  const originalReference = project.calculation?.calculatedAt;
  let tableCounter = 0;
  let eqCounter = 0;
  let figCounter = 0;
  const nextTable = () => ++tableCounter;
  const nextEq = () => ++eqCounter;
  const nextFig = () => ++figCounter;

  const symbols = {
    Es: "<i>E</i><sub>s</sub>",
    nu: "<i>ν</i><sub>s</sub>",
    H: "<i>H</i>",
    gamma: "<i>γ</i>",
    c: "<i>c</i>′",
    phi: "<i>φ</i>′",
    Su: "<i>S</i><sub>u</sub>",
    Vs: "<i>V</i><sub>s</sub>",
    N60: "<i>N</i><sub>60</sub>",
    IP: "<i>I</i><sub>P</sub>",
    w: "<i>w</i>",
  };

  // Metadata 4-column table
  const metaRows = [
    [
      { html: "<strong>Projet</strong>" },
      e(project.name),
      { html: "<strong>Révision</strong>" },
      { val: String(project.revision), cls: "ctr" },
    ],
    [
      { html: "<strong>Dimensions <i>B</i> × <i>L</i></strong>" },
      `${e(input.geometry.B)} × ${e(input.geometry.L)} m`,
      { html: "<strong>Surface <i>A</i></strong>" },
      { val: g ? fmtTex(g.area) + " m²" : "—", cls: "num" },
    ],
    [
      { html: "<strong>Cellules</strong>" },
      { val: g ? String(g.ids.length) : "—", cls: "ctr" },
      { html: "<strong>Interfaces</strong>" },
      { val: g ? String(g.interfaces.length) : "—", cls: "ctr" },
    ],
    [
      { html: "<strong>Date du calcul</strong>" },
      computed
        ? e(new Date(originalReference).toLocaleString("fr-FR"))
        : "Non calculé / périmé",
      { html: "<strong>Schéma</strong>" },
      { val: "v" + project.schemaVersion, cls: "ctr" },
    ],
  ];

  // Section 1: 11 soil parameters
  const parameterRows = Object.entries(catalog.parameterDefinitions).map(
    ([k, d]) => [
      { html: `${e(d.label)} (${symbols[k] || e(k)})` },
      {
        val: input.soil[k] ? fmtTex(Number(input.soil[k])) : "—",
        cls: "num",
      },
      { val: d.unit, cls: "ctr" },
      d.usedByEngine ? "Calcul" : "Complémentaire",
      input.origins[k]?.label || "Rapport requis",
    ],
  );

  // Section 2: Loads and cells
  const loadRows = (g ? g.ids : Object.keys(input.loading.loads)).map((id) => {
    const rawP = Number(input.loading.loads[id]);
    const area = g?.cells[id]?.area;
    const q = Number.isFinite(rawP) && area ? rawP / area : NaN;
    return [
      { val: id, cls: "ctr" },
      { val: Number.isFinite(rawP) ? fmtTex(rawP, 2) : "—", cls: "num" },
      { val: fmtTex(q, 2), cls: "num" },
    ];
  });

  const cellRows = g
    ? g.ids.map((id) => {
        const c = g.cells[id];
        return [
          { val: id, cls: "ctr" },
          { val: fmtTex(c.cx), cls: "num" },
          { val: fmtTex(c.cy), cls: "num" },
          { val: fmtTex(c.area), cls: "num" },
          { val: `${fmtTex(c.tx)} / ${fmtTex(c.ty)}`, cls: "ctr" },
        ];
      })
    : [];

  const warningText = [...document.querySelectorAll("#warnings p")].map(
    (p) => p.textContent,
  );

  // Section 3: Numbered MathML equations
  const eq1 = eqBlock(
    nextEq(),
    mrow(
      mi("m"), mo("="), mfrac(mi("l"), mi("b")),
      mtext(",\u2003"),
      mi("n"), mo("="), mfrac(mi("H"), mi("b")),
      mtext(",\u2003"),
      mi("R"), mo("="), msqrt(mrow(msup(mi("m"), mn("2")), mo("+"), mn("1"))),
      mtext(",\u2003"),
      mi("T"), mo("="), msqrt(mrow(msup(mi("m"), mn("2")), mo("+"), msup(mi("n"), mn("2")), mo("+"), mn("1"))),
    ),
  );
  const eq2 = eqBlock(
    nextEq(),
    mrow(
      msub(mi("F"), mn("1")), mo("="),
      mfrac(mrow(msub(mi("A"), mn("0")), mo("+"), msub(mi("A"), mn("1"))), mi("π")),
      mtext(",\u2003"),
      msub(mi("F"), mn("2")), mo("="),
      mfrac(mi("n"), mrow(mn("2"), mi("π"))),
      mi("arctan"),
      mo("("), mfrac(mi("m"), mrow(mi("n"), mi("T"))), mo(")"),
    ),
  );
  const eq3 = eqBlock(
    nextEq(),
    mrow(
      mfrac(msub(mi("s"), mtext("coin")), mi("q")),
      mo("="),
      mfrac(mrow(mi("b"), mo("("), mn("1"), mo("−"), msup(msub(mi("ν"), mi("s")), mn("2")), mo(")")), msub(mi("E"), mi("s"))),
      mo("("),
      msub(mi("F"), mn("1")),
      mo("+"),
      mfrac(mrow(mn("1"), mo("−"), mn("2"), msub(mi("ν"), mi("s"))), mrow(mn("1"), mo("−"), msub(mi("ν"), mi("s")))),
      msub(mi("F"), mn("2")),
      mo(")"),
    ),
  );
  const eq4 = eqBlock(
    nextEq(),
    mrow(
      mi("G"), mo("="),
      mfrac(mrow(mn("1000"), msub(mi("E"), mi("s"))), mrow(mn("2"), mo("("), mn("1"), mo("+"), msub(mi("ν"), mi("s")), mo(")"))),
      mtext(",\u2003"),
      msub(mi("K"), mi("z")), mo("="),
      mfrac(mrow(mn("2"), mi("G"), mi("l")), mrow(mn("1"), mo("−"), msub(mi("ν"), mi("s")))),
      mo("["), mn("0,73"), mo("+"), mn("1,54"),
      msup(mrow(mo("("), mfrac(mi("b"), mi("l")), mo(")")), mn("0,75")),
      mo("]"),
    ),
  );
  const eq5 = eqBlock(
    nextEq(),
    mrow(
      msub(mi("K"), mtext("rx")), mo("="),
      mfrac(mi("G"), mrow(mn("1"), mo("−"), msub(mi("ν"), mi("s")))),
      msup(msub(mi("I"), mi("x")), mn("0,75")),
      msub(mi("C"), mi("x")),
      mtext(",\u2003"),
      msub(mi("K"), mtext("ry")), mo("="),
      mfrac(mi("G"), mrow(mn("1"), mo("−"), msub(mi("ν"), mi("s")))),
      msup(msub(mi("I"), mi("y")), mn("0,75")),
      msub(mi("C"), mi("y")),
    ),
  );
  const eq6 = eqBlock(
    nextEq(),
    mrow(
      msub(mi("K"), mtext("rs")), mo("="), mn("5,57"),
      mfrac(
        mrow(msub(mi("E"), mi("b")), mo("("), mn("1"), mo("−"), msup(msub(mi("ν"), mi("s")), mn("2")), mo(")")),
        mrow(msub(mi("E"), mi("s")), mo("("), mn("1"), mo("−"), msup(msub(mi("ν"), mi("b")), mn("2")), mo(")")),
      ),
      msqrt(mfrac(mi("B"), mi("L"))),
      msup(mrow(mo("("), mfrac(mi("d"), mi("L")), mo(")")), mn("3")),
      mtext(",\u2003"),
      mi("η"), mo("="),
      mfrac(mn("1"), mrow(mn("1"), mo("+"), mi("α"), msub(mi("K"), mtext("rs")))),
    ),
  );
  const eq7 = eqBlock(
    nextEq(),
    mrow(
      mi("s"), mo("="), msub(mi("s"), mtext("rigide")),
      mo("+"), mi("η"), mo("("),
      msub(mi("s"), mtext("souple")), mo("−"), msub(mi("s"), mtext("rigide")),
      mo(")"),
      mtext(",\u2003"),
      msub(mi("V"), mtext("proxy")), mo("="),
      mfrac(
        mrow(mn("12"), msub(mtext("EI"), mtext("eff")), mo("Δ"), msub(mi("s"), mtext("curv"))),
        msup(msub(mi("L"), mtext("span")), mn("3")),
      ),
    ),
  );

  // Build sections 0..3 in strict document order so Tableau n / Figure n / (n) increment sequentially.
  const metaTableHtml = buildTable(
    nextTable(),
    "Identification de l’étude",
    ["22%", "28%", "22%", "28%"],
    ["Champ", "Valeur", "Champ", "Valeur"],
    metaRows,
  );
  const paramTableHtml = buildTable(
    nextTable(),
    "Paramètres géotechniques du terrain",
    ["32%", "14%", "10%", "18%", "26%"],
    ["Paramètre", "Valeur", "Unité", "Usage", "Origine"],
    parameterRows,
  );
  const loadTableHtml = buildTable(
    nextTable(),
    "Charges verticales et pressions tributaires par maille",
    ["24%", "38%", "38%"],
    ["Maille", "Charge verticale <i>P</i> (kN)", "Pression tributaire <i>q</i> (kPa)"],
    loadRows,
  );
  const cellTableHtml = g
    ? buildTable(
        nextTable(),
        "Géométrie des mailles et points d’application",
        ["16%", "18%", "18%", "22%", "26%"],
        ["Maille", "<i>X</i> (m)", "<i>Y</i> (m)", "Surface <i>A</i> (m²)", "Centroïde <i>X</i> / <i>Y</i> (m)"],
        cellRows,
      )
    : "";
  const planFigureHtml = renderPlanFigureSvg(g, input.loading.loads, nextFig());

  // Section 4: Computed results
  let section4Html = '<p class="notice">Aucun résultat actuel à imprimer. Les anciens résultats ont été invalidés. Lancez le calcul sur la page Calcul et résultats.</p>';
  if (computed && response) {
    const EsVal = Number(input.soil.Es),
      nuVal = Number(input.soil.nu);
    const bHalf = g ? Math.min(g.B, g.L) / 2 : NaN,
      lHalf = g ? Math.max(g.B, g.L) / 2 : NaN;
    const IxVal = g ? (g.B * g.L ** 3) / 12 : NaN,
      IyVal = g ? (g.L * g.B ** 3) / 12 : NaN;

    const synthHtml = `<div class="synthesis-box"><strong>Synthèse des résultats</strong>\u00A0: ` +
      `tassement central rigide <i>s</i><sub>0</sub> = <strong>${e(fmtTex(response.s0))} mm</strong>` +
      (stats
        ? ` ; minimum estimé <i>s</i><sub>min</sub> = <strong>${e(fmtTex(stats.min.s))} mm</strong>` +
          ` ; maximum estimé <i>s</i><sub>max</sub> = <strong>${e(fmtTex(stats.max.s))} mm</strong>` +
          ` ; différentiel Δ<i>s</i> = <strong>${e(fmtTex(stats.differential))} mm</strong>` +
          ` ; distorsion maximale <i>β</i><sub>max</sub> = <strong>${e(fmtTex(stats.maxBeta, 7))}</strong>`
        : "") +
      ` ; pentes <i>θ</i><sub>Y</sub> / <i>θ</i><sub>X</sub> = <strong>${e(fmtTex(response.thetaY, 7))} / ${e(fmtTex(response.thetaX, 7))} rad</strong>.</div>`;

    // 4.2 Calculation chains
    const eqN = eqBlock(nextEq(), mrow(mi("N"), mo("="), mo("∑"), msub(mi("P"), mi("i")))) +
      appNumBlock(mrow(mi("N"), mo("="), mo("∑"), msub(mi("P"), mi("i"))), `${e(fmtTex(response.total, 2))} kN`);

    const eqMxMy = eqBlock(
      nextEq(),
      mrow(
        msub(mi("M"), mi("x")), mo("="), mo("−"), mo("∑"), msub(mi("P"), mi("i")), mo("("), msub(mi("y"), mi("i")), mo("−"), mfrac(mi("L"), mn("2")), mo(")"),
        mtext(",\u2003"),
        msub(mi("M"), mi("y")), mo("="), mo("∑"), msub(mi("P"), mi("i")), mo("("), msub(mi("x"), mi("i")), mo("−"), mfrac(mi("B"), mn("2")), mo(")"),
      ),
    ) +
      appNumBlock(
        mrow(msub(mi("M"), mi("x")), mtext(" / "), msub(mi("M"), mi("y"))),
        `${e(fmtTex(response.Mx, 2))} / ${e(fmtTex(response.My, 2))} kN·m`,
      );

    const eqExEy = eqBlock(
      nextEq(),
      mrow(
        msub(mi("e"), mi("x")), mo("="), mfrac(msub(mi("M"), mi("y")), mi("N")),
        mtext(",\u2003"),
        msub(mi("e"), mi("y")), mo("="), mo("−"), mfrac(msub(mi("M"), mi("x")), mi("N")),
      ),
    ) +
      (response.total
        ? appNumBlock(
            mrow(
              msub(mi("e"), mi("x")), mo("="), mfrac(mun(fmtTex(response.My, 2), "kN·m"), mun(fmtTex(response.total, 2), "kN")),
              mtext(",\u2003"),
              msub(mi("e"), mi("y")), mo("="), mo("−"), mfrac(mun(fmtTex(response.Mx, 2), "kN·m"), mun(fmtTex(response.total, 2), "kN")),
            ),
            `${e(fmtTex(response.ex))} / ${e(fmtTex(response.ey))} m`,
          )
        : `<div class="app-num"><span class="app-num-label">Application numérique\u00A0:</span> charge nulle — <span class="result-box">indéterminée</span></div>`);

    const eqG = eqBlock(nextEq(), mrow(mi("G"), mo("="), mfrac(mrow(mn("1000"), msub(mi("E"), mi("s"))), mrow(mn("2"), mo("("), mn("1"), mo("+"), msub(mi("ν"), mi("s")), mo(")"))))) +
      appNumBlock(
        mrow(mi("G"), mo("="), mfrac(mrow(mn("1000"), mo("×"), mun(fmtTex(EsVal), "MPa")), mrow(mn("2"), mo("("), mn("1"), mo("+"), mn(fmtTex(nuVal)), mo(")")))),
        `${e(fmtTex(response.G, 1))} kPa`,
      );

    const eqKz = eqBlock(nextEq(), mrow(msub(mi("K"), mi("z")), mo("="), mfrac(mrow(mn("2"), mi("G"), mi("l")), mrow(mn("1"), mo("−"), msub(mi("ν"), mi("s")))), mo("["), mn("0,73"), mo("+"), mn("1,54"), msup(mrow(mo("("), mfrac(mi("b"), mi("l")), mo(")")), mn("0,75")), mo("]"))) +
      appNumBlock(
        mrow(
          msub(mi("K"), mi("z")), mo("="),
          mfrac(mrow(mn("2"), mo("×"), mun(fmtTex(response.G, 1), "kPa"), mo("×"), mun(fmtTex(lHalf, 2), "m")), mrow(mn("1"), mo("−"), mn(fmtTex(nuVal)))),
          mo("["), mn("0,73"), mo("+"), mn("1,54"), msup(mrow(mo("("), mfrac(mn(fmtTex(bHalf, 2)), mn(fmtTex(lHalf, 2))), mo(")")), mn("0,75")), mo("]"),
        ),
        `${e(fmtTex(response.Kz, 1))} kN/m`,
      );

    const eqKrxKry = eqBlock(
      nextEq(),
      mrow(
        msub(mi("K"), mtext("rx")), mo("="), mfrac(mi("G"), mrow(mn("1"), mo("−"), msub(mi("ν"), mi("s")))), msup(msub(mi("I"), mi("x")), mn("0,75")), msub(mi("C"), mi("x")),
        mtext(",\u2003"),
        msub(mi("K"), mtext("ry")), mo("="), mfrac(mi("G"), mrow(mn("1"), mo("−"), msub(mi("ν"), mi("s")))), msup(msub(mi("I"), mi("y")), mn("0,75")), msub(mi("C"), mi("y")),
      ),
    ) +
      appNumBlock(
        mrow(
          msub(mi("I"), mi("x")), mo("="), mun(fmtTex(IxVal, 1), "m⁴"),
          mtext(", "),
          msub(mi("I"), mi("y")), mo("="), mun(fmtTex(IyVal, 1), "m⁴"),
        ),
        `${e(fmtTex(response.Krx, 1))} / ${e(fmtTex(response.Kry, 1))} kN·m/rad`,
      );

    const eqS0 = eqBlock(nextEq(), mrow(msub(mi("s"), mn("0")), mo("="), mfrac(mrow(mn("1000"), mi("N")), msub(mi("K"), mi("z"))))) +
      appNumBlock(
        mrow(msub(mi("s"), mn("0")), mo("="), mfrac(mrow(mn("1000"), mo("×"), mun(fmtTex(response.total, 2), "kN")), mun(fmtTex(response.Kz, 1), "kN/m"))),
        `${e(fmtTex(response.s0))} mm`,
      );

    const eqTheta = eqBlock(
      nextEq(),
      mrow(
        msub(mi("θ"), mi("x")), mo("="), mo("−"), mfrac(msub(mi("M"), mi("x")), msub(mi("K"), mtext("rx"))),
        mtext(",\u2003"),
        msub(mi("θ"), mi("y")), mo("="), mfrac(msub(mi("M"), mi("y")), msub(mi("K"), mtext("ry"))),
      ),
    ) +
      appNumBlock(
        mrow(
          msub(mi("θ"), mi("x")), mo("="), mo("−"), mfrac(mun(fmtTex(response.Mx, 2), "kN·m"), mun(fmtTex(response.Krx, 1), "kN·m/rad")),
          mtext(",\u2003"),
          msub(mi("θ"), mi("y")), mo("="), mfrac(mun(fmtTex(response.My, 2), "kN·m"), mun(fmtTex(response.Kry, 1), "kN·m/rad")),
        ),
        `${e(fmtTex(response.thetaX, 7))} / ${e(fmtTex(response.thetaY, 7))} rad`,
      );

    const extremesTable = stats
      ? buildTable(
          nextTable(),
          "Extrêmes estimés par échantillonnage spatial",
          ["40%", "60%"],
          ["Grandeur", "Valeur"],
          [
            ["Tassement minimal <i>s</i><sub>min</sub>", { val: `${fmtTex(stats.min.s)} mm (X = ${fmtTex(stats.min.x)} m, Y = ${fmtTex(stats.min.y)} m)`, cls: "num" }],
            ["Tassement maximal <i>s</i><sub>max</sub>", { val: `${fmtTex(stats.max.s)} mm (X = ${fmtTex(stats.max.x)} m, Y = ${fmtTex(stats.max.y)} m)`, cls: "num" }],
            ["Tassement différentiel Δ<i>s</i>", { val: `${fmtTex(stats.differential)} mm`, cls: "num" }],
            ["Distorsion maximale <i>β</i><sub>max</sub>", { val: fmtTex(stats.maxBeta, 8), cls: "num" }],
            ["Résolution de grille", `${stats.resolution} × ${stats.resolution} + points/centroïdes (${stats.count} évaluations ; pas ${fmtTex(stats.dx)} / ${fmtTex(stats.dy)} m)`],
          ].map(([k, v]) => [k.includes("<") ? { html: k } : k, v]),
        )
      : "";

    const cutTable = buildTable(
      nextTable(),
      "Tassements aux points de la coupe d’observation",
      ["34%", "22%", "22%", "22%"],
      ["Point", "<i>X</i> (m)", "<i>Y</i> (m)", "Tassement <i>s</i> (mm)"],
      points.map((pt) => [
        pt.name,
        { val: fmtTex(pt.x), cls: "num" },
        { val: fmtTex(pt.y), cls: "num" },
        { val: fmtTex(pt.settlement), cls: "num" },
      ]),
    );

    const cutFigure = renderProfileFigureSvg(points, nextFig());

    const ifaceTable = buildTable(
      nextTable(),
      "Différentiels, distorsions et cisaillement indicatif aux interfaces",
      ["14%", "11%", "12%", "13%", "13%", "12%", "12%", "13%"],
      [
        "Interface",
        "Δ<i>q</i> (kPa)",
        "Δ<i>s</i><sub>tot</sub> (mm)",
        "Δ<i>s</i><sub>curv</sub> (mm)",
        "<i>β</i>",
        "<i>V</i><sub>proxy</sub> (kN/m)",
        "<i>V</i><sub>Rd,c</sub> (kN/m)",
        "Ratio",
      ],
      rows.map((r) => [
        { val: r.id, cls: "ctr" },
        { val: fmtTex(r.dq), cls: "num" },
        { val: fmtTex(r.dsTot), cls: "num" },
        { val: fmtTex(r.dsCurv), cls: "num" },
        { val: fmtTex(r.beta, 7), cls: "num" },
        { val: r.applicable ? fmtTex(r.Ved) : "N/A", cls: "num" },
        { val: r.applicable ? fmtTex(r.V_rdc) : "N/A", cls: "num" },
        { val: r.applicable ? fmtTex(r.ratio) : "N/A", cls: "num" },
      ]),
      "report-table-interfaces",
    );

    section4Html = `<h4>4.1 Synthèse</h4>${synthHtml}` +
      `<h4>4.2 Grandeurs globales et applications numériques</h4>${eqN}${eqMxMy}${eqExEy}${eqG}${eqKz}${eqKrxKry}${eqS0}${eqTheta}` +
      `<h4>4.3 Extrêmes estimés</h4>${extremesTable}` +
      `<h4>4.4 Points de la coupe</h4>${cutTable}${cutFigure}` +
      `<h4>4.5 Interfaces inter-mailles</h4>${ifaceTable}`;
  }

  return `<div lang="fr" class="report-latex">` +
    `<header class="report-heading">` +
    `<h2 class="report-doc-title">Note de calcul de tassement</h2>` +
    `<p class="report-doc-subtitle">Radier sur sol élastique — ${e(project.name)}</p>` +
    `<hr class="report-rule" />` +
    metaTableHtml +
    `</header>` +
    `<h3>1. Données du site et provenance</h3>` +
    `<p>Classe sismique RPS\u00A0: <strong>${e(site?.id)} — ${e(site?.name)}</strong>\u00A0; nature de sol sélectionnée\u00A0: <strong>${e(soil?.name || "Sol personnalisé")}</strong> [1]. Critères\u00A0: ${e(site?.criteria)}. Référence réglementaire\u00A0: ${e(rps.source)}.</p>` +
    `<p>Rapport géotechnique associé\u00A0: ${e(input.reportReference || "Non renseigné — valeurs à vérifier.")}</p>` +
    paramTableHtml +
    `<h3>2. Radier et chargement</h3>` +
    `<p>Épaisseur du radier\u00A0: <strong>${input.raft.rigid ? "limite rigide" : e(fmtTex(Number(input.raft.thickness))) + " m"}</strong>\u00A0; béton\u00A0: <i>E</i><sub>b</sub> = ${e(fmtTex(Number(input.concrete.Eb), 1))} MPa, <i>ν</i><sub>b</sub> = ${e(fmtTex(Number(input.concrete.nub)))}, coefficient d’interpolation <i>α</i> = ${e(fmtTex(Number(input.concrete.alpha)))}.</p>` +
    `<p>Mode de chargement\u00A0: ${e(ctx.loadingLabel)}. Convention des signes\u00A0: forces verticales <i>P</i> positives vers le bas, axe <i>Z</i> vers le haut, <i>M</i><sub>x</sub> = −∑<i>P</i>(<i>y</i> − <i>L</i>/2) et <i>M</i><sub>y</sub> = ∑<i>P</i>(<i>x</i> − <i>B</i>/2).</p>` +
    `<p>Poids propre / combinaisons\u00A0: ${e(input.loading.selfWeightNote || "Non précisé. Aucune charge de poids propre ajoutée automatiquement.")}</p>` +
    `<p>Périmètre\u00A0: ${g ? e(fmtTex(g.perimeter)) : "—"} m\u00A0; volume de béton\u00A0: ${g && !input.raft.rigid ? e(fmtTex(g.area * Number(input.raft.thickness))) + " m³" : "non défini (limite rigide)"}\u00A0; centre géométrique\u00A0: ${g ? `(${e(fmtTex(g.B / 2))} ; ${e(fmtTex(g.L / 2))}) m` : "—"}.</p>` +
    loadTableHtml +
    cellTableHtml +
    planFigureHtml +
    `<h3>3. Hypothèses et méthodes analytiques</h3>` +
    `<p>Le sol est modélisé comme un massif homogène, isotrope et élastique linéaire (tassement immédiat uniquement). La solution souple repose sur la formule de Steinbrenner en couche d’épaisseur finie <i>H</i> et la superposition de Newmark [2]. Les impédances rigides de Gazetas [3] correspondent à un demi-espace homogène sans intervention de <i>H</i>. L’interpolation par rigidité relative <i>K</i><sub>rs</sub> [4] et le proxy d’effort tranchant [6] restent exploratoires.</p>` +
    `${eq1}${eq2}${eq3}` +
    `<p>où <i>b</i>, <i>l</i> sont les demi-dimensions ou dimensions de coin (m), <i>H</i> l’épaisseur compressible (m), <i>E</i><sub>s</sub> le module d’Young du sol (kPa après conversion MPa → kPa) et <i>ν</i><sub>s</sub> le coefficient de Poisson du sol.</p>` +
    `${eq4}${eq5}${eq6}${eq7}` +
    `<p>où <i>G</i> est le module de cisaillement du sol (kPa), <i>K</i><sub>z</sub> la raideur verticale (kN/m), <i>K</i><sub>rx</sub>, <i>K</i><sub>ry</sub> les raideurs de basculement (kN·m/rad), <i>K</i><sub>rs</sub> le ratio de rigidité relative sol-structure [4], <i>η</i> le facteur d’atténuation et <i>V</i><sub>proxy</sub> l’effort tranchant estimé entre mailles voisines [6].</p>` +
    `<h3>4. Résultats numériques</h3>${section4Html}` +
    `<h3>5. Limites et points de vigilance</h3>` +
    (warningText.length ? `<ul>${warningText.map((w) => `<li>${e(w)}</li>`).join("")}</ul>` : `<p>Aucune alerte.</p>`) +
    `<h3>6. Références</h3>` +
    `<ol class="report-refs">` +
    `<li>[1] RPS 2000 version 2011, §9.1 tableau 9.1 (p. 76) et §5.2.3.2 tableau 5.2 (p. 42).</li>` +
    `<li>[2] Steinbrenner (1934), <i>Tafeln zur Setzungsberechnung</i> ; Bowles (1996), <i>Foundation Analysis and Design</i>, chap. 5 ; superposition de Newmark.</li>` +
    `<li>[3] Gazetas (1991), DOI 10.1061/(ASCE)0733-9410(1991)117:9(1363) ; NIST GCR 12-917-21, tableau 2-2a.</li>` +
    `<li>[4] Horikoshi &amp; Randolph (1997), ratio repris par Agaiby &amp; Mayne, GDOT (2016), §3.6, équation 3.14.</li>` +
    `<li>[5] NASEM (2024), <i>Design of Piles for Downdrag</i>, tableau 2.2.5 (AASHTO 2020).</li>` +
    `<li>[6] EN 1992-1-1 §6.2.2 : repère de résistance (<i>f</i><sub>ck</sub> = 25 MPa, <i>ρ</i><sub>l</sub> = 0,005, <i>d</i><sub>utile</sub> = 0,9<i>d</i>, <i>C</i><sub>Rd,c</sub> = 0,12, <i>σ</i><sub>cp</sub> = 0).</li>` +
    `</ol>` +
    `</div>`;
}
