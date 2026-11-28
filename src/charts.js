// SVG views adapted from the original. No soil data are defined here.
export function createViews(ctx) {
  const {
    appState,
    CELLS,
    LOADS,
    calculateFlexibleSettlement,
    getRigidSettlement,
    calculateRealSettlement,
    computeInterfaceShearRows,
    ec2ShearCapacity,
  } = ctx;
  function renderRaftSchema() {
    const g = ctx.getGeometry();
    if (!g) return;
    const model = LOADS[appState.modelKey],
      svg = document.getElementById("raftSvg");
    const scale = 420 / Math.max(g.B, g.L),
      w = g.B * scale,
      h = g.L * scale;
    svg.dataset.scale = scale;
    const boxWidth = Math.max(w + 110, 340);
    svg.setAttribute("viewBox", `0 0 ${boxWidth} ${h + 110}`);
    document
      .getElementById("raftViewport")
      .setAttribute("transform", `translate(${(boxWidth - w) / 2 + 10},50)`);
    const sx = (x) => x * scale,
      sy = (y) => (g.L - y) * scale;
    const ns = "http://www.w3.org/2000/svg";
    const node = (tag, attrs, text, parent) => {
      const n = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      if (text !== undefined) n.textContent = text;
      parent.append(n);
      return n;
    };
    const groups = Object.fromEntries(
      [
        "cellsGroup",
        "interfacesGroup",
        "columnsGroup",
        "cutLineGroup",
        "customPinsGroup",
        "resultantGroup",
        "rulerX",
        "rulerY",
      ].map((id) => {
        const n = document.getElementById(id);
        n.replaceChildren();
        return [id, n];
      }),
    );
    const pressures = g.ids.map((id) => model.loads[id] / g.cells[id].area),
      maxQ = Math.max(1e-12, ...pressures.filter(Number.isFinite)),
      maxP = Math.max(1, ...Object.values(model.loads).filter(Number.isFinite));
    for (const id of g.ids) {
      const c = g.cells[id],
        rawP = model.loads[id],
        P = Number.isFinite(rawP) ? rawP : 0,
        q = P / c.area;
      const rect = node(
        "rect",
        {
          x: sx(c.x0),
          y: sy(c.y1),
          width: (c.x1 - c.x0) * scale,
          height: (c.y1 - c.y0) * scale,
          fill: getPressureColor(q, maxQ),
          stroke: "#aaa0a0",
          "stroke-width": 1,
          class: "cell-rect",
          "data-cell-id": id,
        },
        undefined,
        groups.cellsGroup,
      );
      node(
        "title",
        {},
        `${id} : X=${c.cx}, Y=${c.cy} m ; S=${c.area.toFixed(4)} m² ; P=${P} kN ; q=${q.toFixed(3)} kPa`,
        rect,
      );
      const fs = Math.max(
        7,
        Math.min(
          13,
          Math.min((c.x1 - c.x0) * scale, (c.y1 - c.y0) * scale) / 5,
        ),
      );
      node(
        "text",
        {
          x: sx(c.x0) + 4,
          y: sy(c.y0) - 5,
          "text-anchor": "start",
          "font-size": fs,
          fill: "#35353d",
          "font-weight": 600,
        },
        id,
        groups.cellsGroup,
      );
      const x = sx(ctx.isUniform() ? c.tx : c.cx),
        y = sy(ctx.isUniform() ? c.ty : c.cy),
        length = (25 * Math.max(0, P)) / maxP;
      node(
        "line",
        {
          x1: x,
          y1: y - length,
          x2: x,
          y2: y,
          stroke: "#35353d",
          "stroke-width": 1.5,
          opacity: P > 0 ? 1 : 0,
        },
        undefined,
        groups.columnsGroup,
      );
      node(
        "path",
        {
          opacity: P > 0 ? 1 : 0,
          d: `M${x - 3},${y - 4}L${x},${y}L${x + 3},${y - 4}`,
          fill: "none",
          stroke: "#35353d",
        },
        undefined,
        groups.columnsGroup,
      );
      node(
        "text",
        {
          x,
          y: y - length - 3,
          "text-anchor": "middle",
          "font-size": fs,
          fill: "#35353d",
          class: "raft-load-value",
          "data-cell-id": id,
        },
        Number.isFinite(rawP)
          ? P.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " kN"
          : "—",
        groups.columnsGroup,
      );
    }
    if (appState.showShearEdges) {
      const rows = ctx.isComputed?.()
        ? computeInterfaceShearRows(appState.modelKey, appState.thickness)
        : g.interfaces.map((i) => ({ ...i, ratio: 0, applicable: false }));
      for (const r of rows) {
        const line = node(
          "line",
          {
            x1: sx(r.x1),
            y1: sy(r.y1),
            x2: sx(r.x2),
            y2: sy(r.y2),
            stroke: !r.applicable
              ? "#a8a29e"
              : r.ratio > 1
                ? "#b56f5f"
                : r.ratio > 0.75
                  ? "#ad915d"
                  : "#879580",
            "stroke-width": r.ratio > 1 ? 3 : 1.5,
          },
          undefined,
          groups.interfacesGroup,
        );
        node("title", {}, r.id || r.c1 + "|" + r.c2, line);
      }
    }
    const pts = appState.customPoints
      .slice(0, appState.placedCount)
      .filter(Boolean);
    if (pts.length > 1)
      node(
        "polyline",
        {
          points: pts.map((p) => sx(p.x) + "," + sy(p.y)).join(" "),
          fill: "none",
          stroke: "#35353d",
          "stroke-dasharray": "5,3",
        },
        undefined,
        groups.cutLineGroup,
      );
    pts.forEach((p, i) => {
      if (i === appState.activePointIndex)
        node(
          "circle",
          { cx: sx(p.x), cy: sy(p.y), r: 14, fill: "rgba(181,126,91,.14)" },
          undefined,
          groups.customPinsGroup,
        );
      node(
        "circle",
        {
          cx: sx(p.x),
          cy: sy(p.y),
          r: 9,
          fill: ["#35353d", "#ad8e60", "#87848b"][i],
          stroke: "white",
          "stroke-width": 2,
        },
        undefined,
        groups.customPinsGroup,
      );
      node(
        "text",
        {
          x: sx(p.x),
          y: sy(p.y) + 4,
          "text-anchor": "middle",
          "font-size": 12,
          fill: "white",
        },
        i + 1,
        groups.customPinsGroup,
      );
    });
    const r = ctx.getResultants();
    if (r.total > 0 && Number.isFinite(r.xR) && Number.isFinite(r.yR)) {
      node(
        "path",
        {
          d: `M${sx(r.xR) - 6},${sy(r.yR) - 6}l12,12m0,-12l-12,12`,
          stroke: "#778ba2",
          "stroke-width": 2,
        },
        undefined,
        groups.resultantGroup,
      );
      node(
        "text",
        { x: sx(r.xR) + 9, y: sy(r.yR) - 9, "font-size": 12, fill: "#667c96" },
        "R",
        groups.resultantGroup,
      );
    }
    const xCols = g.ids.filter((id) => g.cells[id].row === 0);
    const yRows = g.ids.filter((id) => g.cells[id].col === 0);
    for (const [cellIds, axis] of [
      [xCols, "X"],
      [yRows, "Y"],
    ]) {
      const target = groups["ruler" + axis];
      cellIds.forEach((id, i) => {
        if (cellIds.length > 8 && i % 2) return;
        const c = g.cells[id];
        const size = axis === "X" ? c.x1 - c.x0 : c.y1 - c.y0;
        const x = axis === "X" ? sx((c.x0 + c.x1) / 2) : -12,
          y = axis === "X" ? -16 : sy((c.y0 + c.y1) / 2) + 4;
        node(
          "text",
          {
            x,
            y,
            "text-anchor": axis === "X" ? "middle" : "end",
            "font-size": 10,
            fill: "#78716c",
          },
          `${size.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}`,
          target,
        );
      });
    }
    node(
      "text",
      {
        x: w / 2,
        y: -37,
        "text-anchor": "middle",
        "font-size": 13,
        fill: "#35353d",
      },
      `B = ${g.B} m · X`,
      groups.rulerX,
    );
    node(
      "text",
      {
        x: -50,
        y: h / 2,
        transform: `rotate(-90 -50 ${h / 2})`,
        "text-anchor": "middle",
        "font-size": 13,
        fill: "#35353d",
      },
      `L = ${g.L} m · Y`,
      groups.rulerY,
    );
  }

  function getPressureColor(q, maxQ) {
    if (q <= 0) return "#ffffff";
    const ratio = Math.min(1.0, q / maxQ);
    if (ratio < 0.35) return "#edf0f0";
    if (ratio < 0.65) return "#f1e6d6";
    if (ratio < 0.85) return "#ead0bb";
    return "#dfb3a1";
  }

  /* =========================================================================
       7. GRAPHE DE CUVETTE ANALYTIQUE (Avec mention P1 / P2 / P3 à côté des valeurs)
       ========================================================================= */
  function drawSettlementGraph() {
    const svg = document.getElementById("curveSvg");
    svg.innerHTML = "";
    svg.style.minWidth = "";

    const width = 850;
    const height = 580;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

    // Marges latérales ajustées pour maximiser la largeur du tracé tout en gardant P1 / P3 lisibles
    const margin = { top: 75, right: 95, bottom: 60, left: 95 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    const activePts = appState.customPoints
      .slice(0, appState.placedCount)
      .filter(Boolean);
    const count = activePts.length;

    let cutPoints = [];
    let totalDist = 0.01;
    let d12 = 0;
    let d23 = 0;
    let maxSettlementAlongCut = -Infinity;
    let minSettlementAlongCut = Infinity;
    let maxSettlementDist = 0;
    const pathPoints = [];
    const pathPointsFlx = [];
    const pathPointsRgd = [];
    const pathPointsD40 = [];
    const pathPointsD60 = [];
    const pathPointsD80 = [];

    if (count === 1) {
      const p1 = activePts[0];
      const s1 = calculateRealSettlement(
        appState.modelKey,
        p1.x,
        p1.y,
        appState.thickness,
      );
      cutPoints = [
        {
          ptLabel: "P1",
          name: `0 (Pt 1: ${p1.x.toFixed(1)}; ${p1.y.toFixed(1)})`,
          x: p1.x,
          y: p1.y,
          dist: 0.0,
          s: s1,
        },
      ];
      maxSettlementAlongCut = s1;
      maxSettlementDist = 0.0;
    } else if (count >= 2) {
      const p1 = activePts[0];
      const p2 = activePts[1];
      d12 = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);

      if (count === 2) {
        totalDist = Math.max(0.01, d12);
        cutPoints = [
          {
            ptLabel: "P1",
            name: `0 (Pt 1: ${p1.x.toFixed(1)}; ${p1.y.toFixed(1)})`,
            x: p1.x,
            y: p1.y,
            dist: 0.0,
            s: calculateRealSettlement(
              appState.modelKey,
              p1.x,
              p1.y,
              appState.thickness,
            ),
          },
          {
            ptLabel: "P2",
            name: `${d12.toFixed(1)} m (Pt 2: ${p2.x.toFixed(1)}; ${p2.y.toFixed(1)})`,
            x: p2.x,
            y: p2.y,
            dist: d12,
            s: calculateRealSettlement(
              appState.modelKey,
              p2.x,
              p2.y,
              appState.thickness,
            ),
          },
        ];
      } else {
        const p3 = activePts[2];
        d23 = Math.sqrt((p3.x - p2.x) ** 2 + (p3.y - p2.y) ** 2);
        totalDist = Math.max(0.01, d12 + d23);
        cutPoints = [
          {
            ptLabel: "P1",
            name: `0 (Pt 1: ${p1.x.toFixed(1)}; ${p1.y.toFixed(1)})`,
            x: p1.x,
            y: p1.y,
            dist: 0.0,
            s: calculateRealSettlement(
              appState.modelKey,
              p1.x,
              p1.y,
              appState.thickness,
            ),
          },
          {
            ptLabel: "P2",
            name: `${d12.toFixed(1)} m (Pt 2: ${p2.x.toFixed(1)}; ${p2.y.toFixed(1)})`,
            x: p2.x,
            y: p2.y,
            dist: d12,
            s: calculateRealSettlement(
              appState.modelKey,
              p2.x,
              p2.y,
              appState.thickness,
            ),
          },
          {
            ptLabel: "P3",
            name: `${totalDist.toFixed(1)} m (Pt 3: ${p3.x.toFixed(1)}; ${p3.y.toFixed(1)})`,
            x: p3.x,
            y: p3.y,
            dist: totalDist,
            s: calculateRealSettlement(
              appState.modelKey,
              p3.x,
              p3.y,
              appState.thickness,
            ),
          },
        ];
      }

      // Échantillonnage fin (120 points) uniquement entre les points placés (1->2 ou 1->2->3)
      const numSamples = 120;
      for (let i = 0; i <= numSamples; i++) {
        const t = i / numSamples;
        const curDist = t * totalDist;
        let curX, curY;

        if (count === 2 || curDist <= d12) {
          const segT = d12 > 0 ? curDist / d12 : 0;
          curX = p1.x + segT * (p2.x - p1.x);
          curY = p1.y + segT * (p2.y - p1.y);
        } else {
          const p3 = activePts[2];
          const segT = d23 > 0 ? (curDist - d12) / d23 : 0;
          curX = p2.x + segT * (p3.x - p2.x);
          curY = p2.y + segT * (p3.y - p2.y);
        }

        const sVal = calculateRealSettlement(
          appState.modelKey,
          curX,
          curY,
          appState.thickness,
        );
        if (sVal > maxSettlementAlongCut) {
          maxSettlementAlongCut = sVal;
          maxSettlementDist = curDist;
        }
        if (sVal < minSettlementAlongCut) minSettlementAlongCut = sVal;

        pathPoints.push({ dist: curDist, s: sVal, x: curX, y: curY });

        if (appState.showComparison) {
          const sFlx = calculateFlexibleSettlement(
            appState.modelKey,
            curX,
            curY,
          );
          const sRgd = getRigidSettlement(appState.modelKey, curX, curY);
          const s40 = calculateRealSettlement(
            appState.modelKey,
            curX,
            curY,
            0.4,
          );
          const s60 = calculateRealSettlement(
            appState.modelKey,
            curX,
            curY,
            0.6,
          );
          const s80 = calculateRealSettlement(
            appState.modelKey,
            curX,
            curY,
            0.8,
          );

          minSettlementAlongCut = Math.min(
            minSettlementAlongCut,
            sFlx,
            sRgd,
            s40,
            s60,
            s80,
          );
          pathPointsFlx.push({ dist: curDist, s: sFlx });
          pathPointsRgd.push({ dist: curDist, s: sRgd });
          pathPointsD40.push({ dist: curDist, s: s40 });
          pathPointsD60.push({ dist: curDist, s: s60 });
          pathPointsD80.push({ dist: curDist, s: s80 });
        }
      }
    }

    // Échelle des tassements vers le bas (0->max par défaut, ou zoomée sur la bande active)
    const maxValGlobal =
      count > 0
        ? Math.max(
            maxSettlementAlongCut,
            ...pathPointsFlx.map((p) => p.s),
            ...pathPointsRgd.map((p) => p.s),
            25.0,
          )
        : 30.0;
    const minValGlobal =
      count >= 2 && isFinite(minSettlementAlongCut)
        ? minSettlementAlongCut
        : 0.0;
    const sMinAxis =
      appState.zoomY && count >= 2
        ? Math.floor((minValGlobal - 1.5) / 2.0) * 2.0
        : Math.min(0, Math.floor(minValGlobal / 5) * 5);
    const sMaxAxis =
      appState.zoomY && count >= 2
        ? Math.ceil((maxSettlementAlongCut + 1.5) / 2.0) * 2.0
        : Math.ceil((maxValGlobal + 4.0) / 5.0) * 5.0;

    const scaleX = (dist) =>
      count <= 1 ? margin.left : margin.left + (dist / totalDist) * plotW;
    const scaleS = (sVal) =>
      margin.top +
      ((sVal - sMinAxis) / Math.max(1.0, sMaxAxis - sMinAxis)) * plotH;

    // -------------------------------------------------------------
    // 1. Grille fine en pointillés
    // -------------------------------------------------------------
    const gridG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    gridG.setAttribute("stroke", "#dbd7d5");
    gridG.setAttribute("stroke-width", "1");
    gridG.setAttribute("stroke-dasharray", "3,3");

    const sSpan = sMaxAxis - sMinAxis;
    const rawStep = Math.max(1e-9, sSpan / 8);
    const sStep =
      Math.pow(10, Math.floor(Math.log10(rawStep))) *
      [1, 2, 5, 10].find(
        (v) => v * Math.pow(10, Math.floor(Math.log10(rawStep))) >= rawStep,
      );
    for (
      let sVal = sMinAxis + sStep;
      sVal <= sMaxAxis - sStep * 0.4;
      sVal += sStep
    ) {
      const yPos = scaleS(sVal);
      const gLine = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      gLine.setAttribute("x1", margin.left);
      gLine.setAttribute("y1", yPos);
      gLine.setAttribute("x2", margin.left + plotW + 15);
      gLine.setAttribute("y2", yPos);
      gridG.appendChild(gLine);
    }

    cutPoints.forEach((p) => {
      const xPos = scaleX(p.dist);
      const gLine = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      gLine.setAttribute("x1", xPos);
      gLine.setAttribute("y1", margin.top);
      gLine.setAttribute("x2", xPos);
      gLine.setAttribute("y2", margin.top + plotH);
      gridG.appendChild(gLine);
    });
    svg.appendChild(gridG);

    // -------------------------------------------------------------
    // 2. Axes principaux avec flèches (trait fin noir)
    // -------------------------------------------------------------
    const axesG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    axesG.setAttribute("stroke", "#35353d");
    axesG.setAttribute("stroke-width", "1.2");

    // Axe horizontal en haut
    const xAxis = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "line",
    );
    xAxis.setAttribute("x1", margin.left - 20);
    xAxis.setAttribute("y1", margin.top);
    xAxis.setAttribute("x2", margin.left + plotW + 30);
    xAxis.setAttribute("y2", margin.top);
    axesG.appendChild(xAxis);

    const arrowX = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "path",
    );
    const arrowXPos = margin.left + plotW + 30;
    arrowX.setAttribute(
      "d",
      `M ${arrowXPos - 8} ${margin.top - 4} L ${arrowXPos} ${margin.top} L ${arrowXPos - 8} ${margin.top + 4}`,
    );
    arrowX.setAttribute("fill", "none");
    axesG.appendChild(arrowX);

    // Axe S vertical orienté vers le bas (démarre exactement à margin.top, sans couper les libellés au-dessus)
    const sAxis = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "line",
    );
    sAxis.setAttribute("x1", margin.left);
    sAxis.setAttribute("y1", margin.top);
    sAxis.setAttribute("x2", margin.left);
    sAxis.setAttribute("y2", margin.top + plotH + 25);
    axesG.appendChild(sAxis);

    const arrowS = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "path",
    );
    const arrowSPos = margin.top + plotH + 25;
    arrowS.setAttribute(
      "d",
      `M ${margin.left - 4} ${arrowSPos - 8} L ${margin.left} ${arrowSPos} L ${margin.left + 4} ${arrowSPos - 8}`,
    );
    arrowS.setAttribute("fill", "none");
    axesG.appendChild(arrowS);
    svg.appendChild(axesG);

    // -------------------------------------------------------------
    // 3. Libellés des axes et Titre officiel
    // -------------------------------------------------------------
    const labelsG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    labelsG.setAttribute("fill", "#35353d");
    labelsG.setAttribute("font-family", "Inter, Arial, sans-serif");

    // Titre supprimé à la demande de l'utilisateur

    // Libellé axe horizontal
    const xLabel = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "text",
    );
    xLabel.setAttribute("x", margin.left + plotW + 40);
    xLabel.setAttribute("y", margin.top + 5);
    xLabel.setAttribute("font-size", "15");
    xLabel.setAttribute("font-style", "normal");
    xLabel.textContent = "ℓ (m)";
    labelsG.appendChild(xLabel);

    // Libellé axe vertical
    const sLabel = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "text",
    );
    sLabel.setAttribute("x", margin.left);
    sLabel.setAttribute("y", margin.top + plotH + 46);
    sLabel.setAttribute("font-size", "15");
    sLabel.setAttribute("text-anchor", "middle");
    sLabel.textContent = "Tassement s (mm)";
    labelsG.appendChild(sLabel);

    // Graduations sur l'axe vertical avec anti-collision stricte
    const startPtS = cutPoints && cutPoints[0] ? cutPoints[0].s : -999;
    for (
      let sVal = sMinAxis + sStep;
      sVal <= sMaxAxis - sStep * 0.4;
      sVal += sStep
    ) {
      const yPos = scaleS(sVal);

      const tLine = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      tLine.setAttribute("x1", margin.left - 5);
      tLine.setAttribute("y1", yPos);
      tLine.setAttribute("x2", margin.left);
      tLine.setAttribute("y2", yPos);
      tLine.setAttribute("stroke", "#35353d");
      tLine.setAttribute("stroke-width", "1.1");
      labelsG.appendChild(tLine);

      const yStartPt = scaleS(startPtS);
      if (
        count > 0 &&
        (Math.abs(yPos - yStartPt) < 22 || Math.abs(sVal - startPtS) < 2.2)
      ) {
        continue;
      }

      const tickVal = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      tickVal.setAttribute("x", margin.left - 12);
      tickVal.setAttribute("y", yPos + 4);
      tickVal.setAttribute("font-size", "14.5");
      tickVal.setAttribute("text-anchor", "end");
      tickVal.textContent = sVal.toString();
      labelsG.appendChild(tickVal);
    }

    // Repères nommés en haut sur l'axe horizontal (espacés verticalement vers le haut)
    cutPoints.forEach((p) => {
      const xPos = scaleX(p.dist);
      const nameEl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      nameEl.setAttribute("x", xPos);
      nameEl.setAttribute("y", margin.top - 16);
      nameEl.setAttribute("font-size", "14.5");
      nameEl.setAttribute("font-weight", "500");
      nameEl.setAttribute("text-anchor", "middle");
      nameEl.textContent = p.name;
      labelsG.appendChild(nameEl);

      const tLine = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      tLine.setAttribute("x1", xPos);
      tLine.setAttribute("y1", margin.top - 5);
      tLine.setAttribute("x2", xPos);
      tLine.setAttribute("y2", margin.top);
      tLine.setAttribute("stroke", "#35353d");
      tLine.setAttribute("stroke-width", "1.1");
      labelsG.appendChild(tLine);
    });
    svg.appendChild(labelsG);

    // Si aucun point placé, afficher une invite discrète
    if (count === 0) {
      const hintEl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      hintEl.setAttribute("x", margin.left + plotW / 2);
      hintEl.setAttribute("y", margin.top + plotH / 2 + 10);
      hintEl.setAttribute("text-anchor", "middle");
      hintEl.setAttribute("font-family", "Inter, sans-serif");
      hintEl.setAttribute("font-size", "15");
      hintEl.setAttribute("fill", "#79767d");
      hintEl.textContent =
        "Cliquez sur le radier à gauche pour placer le Point 1 et afficher son tassement.";
      svg.appendChild(hintEl);
      return;
    }

    // -------------------------------------------------------------
    // 4. Tracé de l'enveloppe (Souple / Rigide) + 3 épaisseurs (0.40, 0.60, 0.80 m)
    // -------------------------------------------------------------
    if (appState.showComparison && count >= 2) {
      // Zone ombrée de l'enveloppe Souple <-> Rigide
      const envPts = [
        ...pathPointsFlx.map(
          (p) => `${scaleX(p.dist).toFixed(2)},${scaleS(p.s).toFixed(2)}`,
        ),
        ...pathPointsRgd
          .slice()
          .reverse()
          .map((p) => `${scaleX(p.dist).toFixed(2)},${scaleS(p.s).toFixed(2)}`),
      ].join(" ");
      const envPoly = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "polygon",
      );
      envPoly.setAttribute("points", envPts);
      envPoly.setAttribute("fill", "rgba(181, 126, 91, 0.06)");
      envPoly.setAttribute("stroke", "none");
      svg.appendChild(envPoly);

      const dFlx = buildSvgPath(
        pathPointsFlx.map((p) => ({ x: scaleX(p.dist), y: scaleS(p.s) })),
      );
      const pathFlxEl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      pathFlxEl.setAttribute("d", dFlx);
      pathFlxEl.setAttribute("stroke", "#a0a0a8");
      pathFlxEl.setAttribute("stroke-width", "1.4");
      pathFlxEl.setAttribute("stroke-dasharray", "5,4");
      pathFlxEl.setAttribute("fill", "none");
      svg.appendChild(pathFlxEl);

      const dRgd = buildSvgPath(
        pathPointsRgd.map((p) => ({ x: scaleX(p.dist), y: scaleS(p.s) })),
      );
      const pathRgdEl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      pathRgdEl.setAttribute("d", dRgd);
      pathRgdEl.setAttribute("stroke", "#ad8e60");
      pathRgdEl.setAttribute("stroke-width", "1.4");
      pathRgdEl.setAttribute("stroke-dasharray", "8,3,2,3");
      pathRgdEl.setAttribute("fill", "none");
      svg.appendChild(pathRgdEl);

      // Les 3 épaisseurs en couleurs distinctes
      const thickCurves = [
        {
          pts: pathPointsD40,
          color: "#8795af",
          dVal: 0.4,
          label: "d = 0,40 m",
        },
        {
          pts: pathPointsD60,
          color: "#b67557",
          dVal: 0.6,
          label: "d = 0,60 m",
        },
        {
          pts: pathPointsD80,
          color: "#9c8c83",
          dVal: 0.8,
          label: "d = 0,80 m",
        },
      ];
      thickCurves.forEach((tc) => {
        const pathD = buildSvgPath(
          tc.pts.map((p) => ({ x: scaleX(p.dist), y: scaleS(p.s) })),
        );
        const el = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "path",
        );
        el.setAttribute("d", pathD);
        el.setAttribute("stroke", tc.color);
        el.setAttribute(
          "stroke-width",
          Math.abs(appState.thickness - tc.dVal) < 0.01 ? "2.5" : "1.7",
        );
        el.setAttribute("fill", "none");
        svg.appendChild(el);
      });

      // Légende compacte en haut du graphe
      const legItems = [
        { label: "Souple (d=0)", color: "#a0a0a8", dash: "5,3" },
        { label: "d = 0,40 m", color: "#8795af", dash: "" },
        { label: "d = 0,60 m", color: "#b67557", dash: "" },
        { label: "d = 0,80 m", color: "#9c8c83", dash: "" },
        { label: "Rigide", color: "#ad8e60", dash: "7,3,2,3" },
      ];
      legItems.forEach((li, idx) => {
        const lx = margin.left + idx * 122;
        const ly = 22;
        const lLine = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "line",
        );
        lLine.setAttribute("x1", lx);
        lLine.setAttribute("y1", ly);
        lLine.setAttribute("x2", lx + 20);
        lLine.setAttribute("y2", ly);
        lLine.setAttribute("stroke", li.color);
        lLine.setAttribute("stroke-width", "2.2");
        if (li.dash) lLine.setAttribute("stroke-dasharray", li.dash);
        svg.appendChild(lLine);
        const lTxt = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "text",
        );
        lTxt.setAttribute("x", lx + 24);
        lTxt.setAttribute("y", ly + 3.5);
        lTxt.setAttribute("font-size", "12");
        lTxt.setAttribute("font-weight", "700");
        lTxt.setAttribute("fill", "#35353d");
        lTxt.textContent = li.label;
        svg.appendChild(lTxt);
      });
    }

    // -------------------------------------------------------------
    // 5. Tracé de la courbe sélectionnée (si >= 2 points et hors mode 3 épaisseurs déjà tracé)
    // -------------------------------------------------------------
    if (count >= 2 && true) {
      const dMain = buildSvgPath(
        pathPoints.map((p) => ({ x: scaleX(p.dist), y: scaleS(p.s) })),
      );
      const pathMainEl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      pathMainEl.setAttribute("d", dMain);
      pathMainEl.setAttribute("stroke", "#35353d");
      pathMainEl.setAttribute("stroke-width", "1.8");
      pathMainEl.setAttribute("stroke-linecap", "round");
      pathMainEl.setAttribute("fill", "none");
      svg.appendChild(pathMainEl);
    }

    // -------------------------------------------------------------
    // 6. Points pleins et annotations numériques avec mention P1 / P2 / P3
    // -------------------------------------------------------------
    const displayPoints = cutPoints.map((p) => ({
      ...p,
      isMax: false,
      isExtraPeak: false,
    }));

    if (count === 1) {
      displayPoints[0].isMax = true;
    } else {
      displayPoints.forEach((p) => {
        if (p.s > maxSettlementAlongCut) {
          maxSettlementAlongCut = p.s;
          maxSettlementDist = p.dist;
        }
      });

      let matchedPeakPoint = null;
      displayPoints.forEach((p) => {
        const dxPx = Math.abs(scaleX(p.dist) - scaleX(maxSettlementDist));
        const dsVal = Math.abs(p.s - maxSettlementAlongCut);
        if (dxPx < 55 || dsVal < 0.25) {
          if (
            !matchedPeakPoint ||
            dsVal < Math.abs(matchedPeakPoint.s - maxSettlementAlongCut)
          ) {
            matchedPeakPoint = p;
          }
        }
      });

      if (matchedPeakPoint) {
        matchedPeakPoint.isMax = true;
      } else if (
        maxSettlementDist > 0.4 &&
        maxSettlementDist < totalDist - 0.4
      ) {
        displayPoints.push({
          ptLabel: null,
          name: "Pic maximal",
          dist: maxSettlementDist,
          s: maxSettlementAlongCut,
          isMax: true,
          isExtraPeak: true,
        });
      }
    }

    displayPoints.sort((a, b) => a.dist - b.dist);

    displayPoints.forEach((p) => {
      p.ptX = scaleX(p.dist);
      p.ptY = scaleS(p.s);
    });

    displayPoints.forEach((p, idx) => {
      // Cercle plein noir proportionné au trait fin
      const dot = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "circle",
      );
      dot.setAttribute("cx", p.ptX);
      dot.setAttribute("cy", p.ptY);
      dot.setAttribute("r", p.isMax ? "4.5" : "3.8");
      dot.setAttribute("fill", "#35353d");
      svg.appendChild(dot);

      // Texte de la valeur avec préfixe P1 / P2 / P3
      const valText = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      valText.setAttribute("font-family", "Inter, Arial, sans-serif");
      valText.setAttribute("font-size", p.isMax ? "15.5" : "14.5");
      valText.setAttribute("font-weight", p.isMax ? "bold" : "600");
      valText.setAttribute("fill", "#35353d");

      const numStr = p.isMax
        ? `${p.s.toFixed(1).replace(".", ",")} mm`
        : p.s.toFixed(1).replace(".", ",");
      const textVal = p.ptLabel ? `${p.ptLabel} : ${numStr}` : numStr;
      valText.textContent = textVal;

      if (count === 1 || p.dist <= 0.1) {
        valText.setAttribute("x", p.ptX - 12);
        valText.setAttribute("y", p.ptY + 5);
        valText.setAttribute("text-anchor", "end");
      } else if (p.dist >= totalDist - 0.1) {
        valText.setAttribute("x", p.ptX + 12);
        valText.setAttribute("y", p.ptY + 5);
        valText.setAttribute("text-anchor", "start");
      } else {
        const prev = idx > 0 ? displayPoints[idx - 1] : null;
        const next =
          idx < displayPoints.length - 1 ? displayPoints[idx + 1] : null;

        const distPrevX = prev ? p.ptX - prev.ptX : 999;
        const distNextX = next ? next.ptX - p.ptX : 999;

        if (distPrevX < 75) {
          valText.setAttribute("x", p.ptX);
          valText.setAttribute("y", p.ptY + 36);
          valText.setAttribute("text-anchor", "middle");
        } else if (distNextX < 75 && !p.isMax) {
          valText.setAttribute("x", p.ptX);
          valText.setAttribute("y", p.ptY - 14);
          valText.setAttribute("text-anchor", "middle");
        } else {
          valText.setAttribute("x", p.ptX);
          valText.setAttribute("y", p.ptY + 22);
          valText.setAttribute("text-anchor", "middle");
        }
      }

      svg.appendChild(valText);
    });
  }

  function buildSvgPath(points) {
    if (points.length === 0) return "";
    let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)}`;
    }
    return d;
  }

  /* =========================================================================
       8. CALCULS GÉOTECHNIQUES & TRACÉ DU GRAPHE
       ========================================================================= */
  function drawShearRuptureGraph() {
    const svg = document.getElementById("curveSvg");
    svg.innerHTML = "";
    svg.style.minWidth = "";
    const rows = computeInterfaceShearRows(
      appState.modelKey,
      appState.thickness,
    );
    const width = Math.max(850, rows.length * 32),
      height = 580;
    svg.style.minWidth = width > 850 ? width + "px" : "";
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const cap = ec2ShearCapacity(appState.thickness);
    if (appState.thickness <= 0 || appState.thickness >= 100) {
      const text = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      text.setAttribute("x", "425");
      text.setAttribute("y", "250");
      text.setAttribute("text-anchor", "middle");
      text.textContent = "Cisaillement non applicable au cas limite théorique.";
      svg.appendChild(text);
      return;
    }
    const margin = { top: 62, right: 35, bottom: 75, left: 72 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    const title = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "text",
    );
    title.setAttribute("x", width / 2);
    title.setAttribute("y", 30);
    title.setAttribute("text-anchor", "middle");
    title.setAttribute("font-size", "16");
    title.setAttribute("font-weight", "700");
    title.setAttribute("fill", "#35353d");
    const dLbl =
      appState.thickness <= 0
        ? "Souple (d=0)"
        : appState.thickness >= 100
          ? "Rigide"
          : `d = ${appState.thickness.toFixed(2)} m`;
    title.innerHTML = `Effort Tranchant Inter-Mailles <tspan font-family="Georgia, 'Times New Roman', serif" font-style="italic">V</tspan><tspan font-family="Georgia, 'Times New Roman', serif" dy="3.5" font-size="10.5">Ed</tspan><tspan dy="-3.5"> vs Seuil EC2 </tspan><tspan font-family="Georgia, 'Times New Roman', serif" font-style="italic">V</tspan><tspan font-family="Georgia, 'Times New Roman', serif" dy="3.5" font-size="10.5">Rd,c</tspan><tspan dy="-3.5"> — ${appState.modelKey} (${dLbl})</tspan>`;
    svg.appendChild(title);

    const maxV = Math.max(cap.V_rdc * 1.25, ...rows.map((r) => r.Ved), 50);
    const barW = plotW / rows.length;

    rows.forEach((r, i) => {
      const bx = margin.left + i * barW + barW * 0.16;
      const bw = barW * 0.68;
      const bh = (r.Ved / maxV) * plotH;
      const by = margin.top + plotH - bh;
      const rect = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "rect",
      );
      rect.setAttribute("x", bx);
      rect.setAttribute("y", by);
      rect.setAttribute("width", bw);
      rect.setAttribute("height", Math.max(2, bh));
      rect.setAttribute("rx", "3");
      rect.setAttribute(
        "fill",
        r.ratio > 1.0 ? "#b56f5f" : r.ratio > 0.75 ? "#ad915d" : "#789573",
      );
      svg.appendChild(rect);

      const lbl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      lbl.setAttribute("x", bx + bw / 2);
      lbl.setAttribute("y", margin.top + plotH + 18);
      lbl.setAttribute("text-anchor", "middle");
      lbl.setAttribute("font-size", "12");
      lbl.setAttribute("font-weight", "700");
      lbl.setAttribute("fill", "#35353d");
      lbl.textContent = r.id;
      svg.appendChild(lbl);

      const valT = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      valT.setAttribute("x", bx + bw / 2);
      valT.setAttribute("y", by - 5);
      valT.setAttribute("text-anchor", "middle");
      valT.setAttribute("font-size", "11.5");
      valT.setAttribute("font-weight", "700");
      valT.setAttribute("fill", r.ratio > 1.0 ? "#a76454" : "#35353d");
      valT.textContent = r.Ved.toFixed(0);
      svg.appendChild(valT);
    });

    if (cap.V_rdc > 0) {
      const yThr = margin.top + plotH - (cap.V_rdc / maxV) * plotH;
      const thr = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      thr.setAttribute("x1", margin.left);
      thr.setAttribute("y1", yThr);
      thr.setAttribute("x2", margin.left + plotW);
      thr.setAttribute("y2", yThr);
      thr.setAttribute("stroke", "#a76454");
      thr.setAttribute("stroke-width", "2.2");
      thr.setAttribute("stroke-dasharray", "7,4");
      svg.appendChild(thr);

      const thrLbl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      thrLbl.setAttribute("x", margin.left + plotW - 4);
      thrLbl.setAttribute("y", yThr - 6);
      thrLbl.setAttribute("text-anchor", "end");
      thrLbl.setAttribute("font-size", "12.5");
      thrLbl.setAttribute("font-weight", "700");
      thrLbl.setAttribute("fill", "#a76454");
      thrLbl.innerHTML = `Repère de résistance EC2 <tspan font-family="Georgia, 'Times New Roman', serif" font-style="italic">V</tspan><tspan font-family="Georgia, 'Times New Roman', serif" dy="2.5" font-size="8.5">Rd,c</tspan><tspan dy="-2.5"> = ${cap.V_rdc.toFixed(1)} kN/m</tspan>`;
      svg.appendChild(thrLbl);
    }

    const axis = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "polyline",
    );
    axis.setAttribute(
      "points",
      `${margin.left},${margin.top} ${margin.left},${margin.top + plotH} ${margin.left + plotW},${margin.top + plotH}`,
    );
    axis.setAttribute("fill", "none");
    axis.setAttribute("stroke", "#79767d");
    axis.setAttribute("stroke-width", "1.5");
    svg.appendChild(axis);
  }

  function renderShearTable() {
    const tbody = document.getElementById("shearTableBody");
    const badge = document.getElementById("shearSummaryBadge");
    if (!tbody) return;
    const rows = computeInterfaceShearRows(
      appState.modelKey,
      appState.thickness,
    );
    const nRup = rows.filter((r) => r.ratio > 1.0).length;
    if (badge) {
      if (appState.thickness <= 0 || appState.thickness >= 100) {
        badge.textContent =
          "Cas limite théorique (choisir d = 0,40 / 0,60 / 0,80 m pour vérifier EC2)";
        badge.style.color = "#79767d";
      } else {
        badge.textContent =
          nRup > 0
            ? `⚠ ${nRup}/${rows.length} interfaces dépassent le repère indicatif`
            : rows.length
              ? "Toutes les interfaces sous le repère indicatif — sans validation EC2"
              : "Aucune interface : maillage 1 × 1";
        badge.style.color = nRup > 0 ? "#b56f5f" : "#789573";
      }
    }
    tbody.innerHTML = rows
      .map((r) => {
        const bStr = r.beta > 1e-6 ? `1/${Math.round(1.0 / r.beta)}` : "0";
        if (appState.thickness <= 0 || appState.thickness >= 100)
          return `<tr><td>${r.id}</td><td colspan="7">Non applicable au cas limite théorique.</td></tr>`;
        let statusHtml =
          '<span style="color:#789573;font-weight:700;">Sous le repère (indicatif)</span>';
        if (r.ratio > 1.0)
          statusHtml =
            '<span style="color:#b56f5f;font-weight:700;">⚠ Dépassement indicatif</span>';
        else if (r.ratio > 0.75)
          statusHtml =
            '<span style="color:#ad915d;font-weight:700;">● ALERTE (&gt;75%)</span>';
        return `<tr style="border-bottom:1px solid var(--border-color);">
          <td style="padding:7px 10px;font-weight:700;">${r.id}</td>
          <td style="padding:7px 10px;">${r.dq.toFixed(1)}</td>
          <td style="padding:7px 10px;">${r.dsCurv.toFixed(2)}</td>
          <td style="padding:7px 10px;">${bStr}</td>
          <td style="padding:7px 10px;font-weight:700;">${r.Ved.toFixed(1)}</td>
          <td style="padding:7px 10px;">${r.V_rdc.toFixed(1)}</td>
          <td style="padding:7px 10px;font-weight:700;">${r.ratio.toFixed(2)}</td>
          <td style="padding:7px 10px;">${statusHtml}</td>
        </tr>`;
      })
      .join("");
  }

  function drawRigidConvergenceGraph() {
    const svg = document.getElementById("curveSvg");
    svg.innerHTML = "";
    svg.style.minWidth = "";
    const width = 850,
      height = 580;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const margin = { top: 55, right: 45, bottom: 70, left: 75 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    const dMax = Math.max(
      1.5,
      appState.thickness < 100 ? appState.thickness * 1.5 : 1.5,
    );
    const sx = (d) => margin.left + (d / dMax) * plotW;
    const yMinPct = 0.0,
      yMaxPct = 100.0;
    const sy = (pct) =>
      margin.top +
      plotH -
      ((Math.max(yMinPct, pct) - yMinPct) / (yMaxPct - yMinPct)) * plotH;

    const modelDefs = [
      { key: "Actuel", color: "#15803d", label: "Actuel", dash: "", offset: "" },
      { key: "Modèle A", color: "#2563eb", label: "Modèle A", dash: "8,8", offset: "0" },
      { key: "Modèle B", color: "#d97706", label: "Modèle B", dash: "4,12", offset: "8" },
      { key: "Modèle C", color: "#dc2626", label: "Modèle C", dash: "", offset: "" },
    ];

    const cellPts = Object.values(CELLS).map((c) => ({ x: c.cx, y: c.cy }));
    const baseErrors = new Map();
    function similarityRigidPct(modelKey, d) {
      if (!baseErrors.has(modelKey)) {
        const errors = cellPts.map((pt) => {
          const sr = getRigidSettlement(modelKey, pt.x, pt.y),
            sf = calculateFlexibleSettlement(modelKey, pt.x, pt.y);
          return Math.abs(sf - sr) / Math.max(1, Math.abs(sr));
        });
        baseErrors.set(
          modelKey,
          errors.reduce((a, b) => a + b, 0) / errors.length,
        );
      }
      return Math.max(
        0,
        (1 - baseErrors.get(modelKey) * ctx.getAttenuationFactor(d)) * 100,
      );
    }

    // Grille horizontale (70% -> 100%)
    [0, 20, 40, 60, 80, 90, 100].forEach((pct) => {
      const y = sy(pct);
      const gl = document.createElementNS("http://www.w3.org/2000/svg", "line");
      gl.setAttribute("x1", margin.left);
      gl.setAttribute("y1", y);
      gl.setAttribute("x2", margin.left + plotW);
      gl.setAttribute("y2", y);
      gl.setAttribute("stroke", pct === 90 ? "#ad8e60" : "#e1ddda");
      gl.setAttribute("stroke-width", pct === 90 ? "2" : "1");
      gl.setAttribute("stroke-dasharray", pct === 90 ? "7,4" : "4,3");
      svg.appendChild(gl);
      const tl = document.createElementNS("http://www.w3.org/2000/svg", "text");
      tl.setAttribute("x", margin.left - 10);
      tl.setAttribute("y", y + 4);
      tl.setAttribute("text-anchor", "end");
      tl.setAttribute("font-size", "12.5");
      tl.setAttribute("font-weight", pct === 90 ? "700" : "400");
      tl.setAttribute("fill", pct === 90 ? "#ad8e60" : "#79767d");
      tl.textContent = `${pct} %`;
      svg.appendChild(tl);
    });

    // Libellé seuil 90 % (proximité numérique au plan rigide)
    const lbl90 = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "text",
    );
    lbl90.setAttribute("x", margin.left + 12);
    lbl90.setAttribute("y", sy(90) - 8);
    lbl90.setAttribute("text-anchor", "start");
    lbl90.setAttribute("font-size", "13");
    lbl90.setAttribute("font-weight", "700");
    lbl90.setAttribute("fill", "#ad8e60");
    lbl90.textContent = "Seuil proximité numérique au plan rigide = 90 %";
    svg.appendChild(lbl90);

    // Repère vertical d = 0,80 m
    const x80 = sx(0.8);
    const vl80 = document.createElementNS("http://www.w3.org/2000/svg", "line");
    vl80.setAttribute("x1", x80);
    vl80.setAttribute("y1", margin.top);
    vl80.setAttribute("x2", x80);
    vl80.setAttribute("y2", margin.top + plotH);
    vl80.setAttribute("stroke", "#a0a0a8");
    vl80.setAttribute("stroke-width", "1.2");
    vl80.setAttribute("stroke-dasharray", "4,4");
    svg.appendChild(vl80);

    // Tracé des 3 courbes (Modèles A, B, C)
    const labelsAt80 = [];
    modelDefs.forEach((md, idx) => {
      const pts = [];
      for (let i = 0; i <= 90; i++) {
        const d = (i / 90) * dMax;
        pts.push({ x: sx(d), y: sy(similarityRigidPct(md.key, d)) });
      }
      const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      path.setAttribute("d", buildSvgPath(pts));
      path.setAttribute("stroke", md.color);
      path.setAttribute(
        "stroke-width",
        appState.modelKey === md.key ? "2.8" : "2.1",
      );
      if (md.dash) path.setAttribute("stroke-dasharray", md.dash);
      if (md.offset) path.setAttribute("stroke-dashoffset", md.offset);
      path.setAttribute("fill", "none");
      svg.appendChild(path);

      [0.4, 0.6, 0.8].forEach((dVal) => {
        const pct = similarityRigidPct(md.key, dVal);
        const dot = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "circle",
        );
        dot.setAttribute("cx", sx(dVal));
        dot.setAttribute("cy", sy(pct));
        dot.setAttribute("r", "4.5");
        dot.setAttribute("fill", md.color);
        dot.setAttribute("stroke", "#ffffff");
        dot.setAttribute("stroke-width", "1.5");
        const tip = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "title",
        );
        tip.textContent = `${md.label} (d = ${dVal.toFixed(2)} m) : ${pct.toFixed(1)} % du cas rigide`;
        dot.appendChild(tip);
        svg.appendChild(dot);

        if (dVal === 0.8) {
          labelsAt80.push({
            y: sy(pct) + 4,
            color: md.color,
            text: `${pct.toFixed(1).replace(".", ",")} %`,
          });
        }
      });

      // Légende
      const lx = margin.left + 14 + idx * 175;
      const ly = 22;
      const lLine = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      lLine.setAttribute("x1", lx);
      lLine.setAttribute("y1", ly);
      lLine.setAttribute("x2", lx + 22);
      lLine.setAttribute("y2", ly);
      lLine.setAttribute("stroke", md.color);
      lLine.setAttribute("stroke-width", "2.6");
      if (md.dash) lLine.setAttribute("stroke-dasharray", md.dash);
      svg.appendChild(lLine);
      const lTxt = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      lTxt.setAttribute("x", lx + 27);
      lTxt.setAttribute("y", ly + 4);
      lTxt.setAttribute("font-size", "12.5");
      lTxt.setAttribute("font-weight", "700");
      lTxt.setAttribute("fill", "#35353d");
      lTxt.textContent = md.label;
      svg.appendChild(lTxt);

      // Recherche par dichotomie du point d_90 où la courbe coupe le seuil 90 %
      let lo = 0.0,
        hi = dMax;
      for (let k = 0; k < 24; k++) {
        const mid = 0.5 * (lo + hi);
        if (similarityRigidPct(md.key, mid) < 90.0) lo = mid;
        else hi = mid;
      }
      if (
        similarityRigidPct(md.key, dMax) < 90 ||
        similarityRigidPct(md.key, 0) >= 90
      )
        return;
      const d90 = 0.5 * (lo + hi);
      const ix = sx(d90),
        iy = sy(90.0);

      // Petit point d'intersection sur la ligne 90 %
      const iDot = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "circle",
      );
      iDot.setAttribute("cx", ix);
      iDot.setAttribute("cy", iy);
      iDot.setAttribute("r", "3.8");
      iDot.setAttribute("fill", md.color);
      iDot.setAttribute("stroke", "#ffffff");
      iDot.setAttribute("stroke-width", "1.2");
      svg.appendChild(iDot);

      // Flèche grise fine vers la zone basse droite indiquant l'épaisseur d_90
      const targetPos = [
        { tx: sx(1.08), ty: sy(73.5) }, // Modèle A
        { tx: sx(1.08), ty: sy(69.5) }, // Modèle B
        { tx: sx(1.08), ty: sy(77.5) },
        { tx: sx(1.08), ty: sy(55) }, // Modèle C
      ][idx];
      const arr = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      arr.setAttribute("x1", ix);
      arr.setAttribute("y1", iy + 4);
      arr.setAttribute("x2", targetPos.tx - 6);
      arr.setAttribute("y2", targetPos.ty - 3);
      arr.setAttribute("stroke", "#a0a0a8");
      arr.setAttribute("stroke-width", "1.15");
      svg.appendChild(arr);

      // Pointe de flèche grise fine
      const ang = Math.atan2(
        targetPos.ty - 3 - (iy + 4),
        targetPos.tx - 6 - ix,
      );
      const headLen = 6;
      const hx1 = targetPos.tx - 6 - headLen * Math.cos(ang - 0.45);
      const hy1 = targetPos.ty - 3 - headLen * Math.sin(ang - 0.45);
      const hx2 = targetPos.tx - 6 - headLen * Math.cos(ang + 0.45);
      const hy2 = targetPos.ty - 3 - headLen * Math.sin(ang + 0.45);
      const head = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "polyline",
      );
      head.setAttribute(
        "points",
        `${hx1.toFixed(1)},${hy1.toFixed(1)} ${(targetPos.tx - 6).toFixed(1)},${(targetPos.ty - 3).toFixed(1)} ${hx2.toFixed(1)},${hy2.toFixed(1)}`,
      );
      head.setAttribute("fill", "none");
      head.setAttribute("stroke", "#a0a0a8");
      head.setAttribute("stroke-width", "1.15");
      svg.appendChild(head);

      const dLbl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      dLbl.setAttribute("x", targetPos.tx);
      dLbl.setAttribute("y", targetPos.ty);
      dLbl.setAttribute("font-size", "12.5");
      dLbl.setAttribute("font-weight", "700");
      dLbl.setAttribute("fill", md.color);
      dLbl.textContent = `${md.label} : d = ${d90.toFixed(2).replace(".", ",")} m`;
      svg.appendChild(dLbl);
    });
    labelsAt80.sort((a, b) => a.y - b.y);
    let prevY = -Infinity;
    for (const item of labelsAt80) {
      const y = Math.max(item.y, prevY + 15);
      prevY = y;
      const pTxt = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "text",
      );
      pTxt.setAttribute("x", sx(0.8) + 8);
      pTxt.setAttribute("y", y);
      pTxt.setAttribute("font-size", "12");
      pTxt.setAttribute("font-weight", "700");
      pTxt.setAttribute("fill", item.color);
      pTxt.textContent = item.text;
      svg.appendChild(pTxt);
    }

    // Axe X (d en m)
    Array.from({ length: 7 }, (_, i) => (i * dMax) / 6).forEach((d) => {
      const tx = document.createElementNS("http://www.w3.org/2000/svg", "text");
      tx.setAttribute("x", sx(d));
      tx.setAttribute("y", margin.top + plotH + 20);
      tx.setAttribute("text-anchor", "middle");
      tx.setAttribute("font-size", "12.5");
      tx.setAttribute("fill", "#35353d");
      tx.textContent = `${d.toFixed(2).replace(".", ",")} m`;
      svg.appendChild(tx);
    });

    const yLbl = document.createElementNS("http://www.w3.org/2000/svg", "text");
    yLbl.setAttribute("x", 18);
    yLbl.setAttribute("y", margin.top + plotH / 2);
    yLbl.setAttribute("transform", `rotate(-90 18 ${margin.top + plotH / 2})`);
    yLbl.setAttribute("text-anchor", "middle");
    yLbl.setAttribute("font-size", "13.5");
    yLbl.setAttribute("font-weight", "700");
    yLbl.setAttribute("fill", "#35353d");
    yLbl.textContent = "Proximité numérique au plan rigide (%)";
    svg.appendChild(yLbl);

    const axis = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "polyline",
    );
    axis.setAttribute(
      "points",
      `${margin.left},${margin.top} ${margin.left},${margin.top + plotH} ${margin.left + plotW},${margin.top + plotH}`,
    );
    axis.setAttribute("fill", "none");
    axis.setAttribute("stroke", "#79767d");
    axis.setAttribute("stroke-width", "1.5");
    svg.appendChild(axis);
  }

  function exportGraphAsPng() {
    const svg = document.getElementById("curveSvg");
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);

    const canvas = document.getElementById("exportCanvas");
    const ctx = canvas.getContext("2d");

    const width = svg.viewBox.baseVal.width,
      height = svg.viewBox.baseVal.height;
    const pixelRatio = Math.min(2, 8000 / width); // 1700 × 1160 pixels
    canvas.width = width * pixelRatio;
    canvas.height = height * pixelRatio;
    ctx.scale(pixelRatio, pixelRatio);

    const img = new Image();
    const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);

      const pngUrl = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.href = pngUrl;
      const dStr =
        appState.thickness <= 0
          ? "souple"
          : appState.thickness >= 100
            ? "rigide"
            : `d${appState.thickness.toFixed(2)}m`;
      downloadLink.download = `cuvette_tassement_${appState.modelKey.replace(/\s+/g, "_")}_${dStr}.png`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    };
    img.src = url;
  }

  return {
    renderRaftSchema,
    drawSettlementGraph,
    drawShearRuptureGraph,
    drawRigidConvergenceGraph,
    renderShearTable,
    exportGraphAsPng,
  };
}
