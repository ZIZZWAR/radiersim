import {
  createProjectStore,
  LocalProjectRepository,
  calculationIsCurrent,
} from "./project-store.js";
import { mountPages } from "./pages.js";
import { createConfiguration } from "./configuration.js";
import * as engine from "./engine.js";
import { DEMO_GEOMETRY } from "./geometry.js";
import { mappedPreset, loadResultants } from "./loading.js";
import { validate, modelWarnings } from "./validation.js";
import { createViews } from "./charts.js";
import { format as fmt, escapeHTML as esc } from "./report.js";
const $ = (id) => document.getElementById(id);
let storage;
try {
  storage = window.localStorage;
} catch {
  storage = {
    getItem() {
      throw Error("stockage indisponible");
    },
    setItem() {
      throw Error("stockage indisponible");
    },
  };
}
const store = createProjectStore(new LocalProjectRepository(storage)),
  appState = structuredClone(store.getState().view);
let hydrated = false,
  pages,
  configuration,
  catalog,
  rps,
  p = { ...engine.DEFAULTS },
  uniform = false,
  computed = false,
  extremes = null,
  errors = [],
  response = null;
let geometry = DEMO_GEOMETRY;
// The chart adapter holds a stable object; its entries change when the geometry changes.
const CELLS = { ...geometry.cells },
  LOADS = {};
const actualD = (d) => (d >= 100 ? Infinity : d);
const calculateFlexibleSettlement = (key, x, y) =>
  engine.calculateFlexibleSettlement(LOADS[key].loads, x, y, p);
const getRigidSettlement = (key, x, y) =>
  engine.getRigidSettlement(
    LOADS[key].loads,
    x,
    y,
    p,
    key === "Actuel" && uniform,
  );
const calculateRealSettlement = (key, x, y, d) =>
  engine.calculateRealSettlement(
    LOADS[key].loads,
    x,
    y,
    actualD(d),
    p,
    key === "Actuel" && uniform,
  );
const computeInterfaceShearRows = (key, d) =>
  engine.computeInterfaceShearRows(
    LOADS[key].loads,
    actualD(d),
    p,
    key === "Actuel" && uniform,
  );
const views = createViews({
  getAttenuationFactor: (d) => engine.getAttenuationFactor(actualD(d), p),
  isUniform: () => uniform,
  isComputed: () => computed,
  appState,
  CELLS,
  LOADS,
  getGeometry: () => geometry,
  getResultants: () => loadResultants(LOADS.Actuel.loads, uniform, geometry),
  calculateFlexibleSettlement,
  getRigidSettlement,
  calculateRealSettlement,
  computeInterfaceShearRows,
  ec2ShearCapacity: (d) => engine.ec2ShearCapacity(actualD(d)),
});
const persistView = () => {
  if (hydrated) store.updateView(appState);
};
const notifyPages = () => pages?.refresh();
const renderRaftSchema = () => {
  if (geometry && LOADS.Actuel) views.renderRaftSchema();
};
const readNumber = (el, optional = false) =>
  el.value.trim() === "" ? (optional ? null : NaN) : el.valueAsNumber;
const parse = (v, optional = false) =>
  v === "" ? (optional ? null : NaN) : Number(v);
function captureInputs() {
  const config = configuration.capture();
  const loads = configuration.resolve();
  // Preserve typed individual inputs; derived modes persist their resolved forces for an auditable snapshot.
  if (
    config.loading.entry === "total" ||
    config.loading.mode === "uniform" ||
    config.loading.mode.startsWith("preset-")
  )
    config.loading.loads = Object.fromEntries(
      Object.entries(loads).map(([id, v]) => [
        id,
        Number.isFinite(v) ? String(v) : "",
      ]),
    );
  return {
    siteClass: $("siteClass").value,
    soilType: $("soilType").value,
    soil: Object.fromEntries(
      Object.keys(catalog.parameterDefinitions).map((k) => [
        k,
        $("soil-" + k).value,
      ]),
    ),
    concrete: Object.fromEntries(
      ["Eb", "nub", "alpha"].map((k) => [k, $(k).value]),
    ),
    raft: {
      geometryId: "rectangle-cartesian",
      thickness: $("thickness").value,
      rigid: $("thickness").disabled,
    },
    ...config,
    reportReference: $("reportReference").value,
    origins: Object.fromEntries(
      Object.keys(catalog.parameterDefinitions).map((k) => [
        k,
        {
          label: $("soil-" + k).dataset.origin || "Rapport requis",
          details: $("source-" + k).textContent,
        },
      ]),
    ),
  };
}
function markDirty() {
  computed = false;
  extremes = null;
  response = null;
  $("resultsPanel").hidden = true;
  $("shearPanel").hidden = true;
  $("calculationSummary").hidden = true;
  $("calcStatusText").textContent = "Données modifiées — lancez le calcul.";
}
function refreshDraft(geometryChanged = false) {
  if (!hydrated) return false;
  markDirty();
  const input = captureInputs(),
    loads = configuration.resolve();
  uniform = configuration.isUniform();
  geometry = configuration.getGeometry();
  const params = Object.fromEntries(
    Object.entries(catalog.parameterDefinitions).map(([k, d]) => [
      k,
      parse(input.soil[k], !d.usedByEngine),
    ]),
  );
  for (const k of ["Eb", "nub", "alpha"]) params[k] = parse(input.concrete[k]);
  const d = input.raft.rigid ? Infinity : parse(input.raft.thickness);
  errors = configuration
    .getErrors()
    .map((message) => ({ path: "/geometry", message }));
  if (geometry) {
    params.geometry = geometry;
    errors.push(
      ...validate(params, loads, d).map((message) => ({
        path: message.startsWith("Charge")
          ? "/loads"
          : /Épaisseur|Eb|béton|α|alpha/.test(message)
            ? "/geometry"
            : "/soil",
        message,
      })),
    );
  } else
    errors.push({
      path: "/geometry",
      message: "Corriger la géométrie et les axes avant de calculer.",
    });
  // Distribution failures belong to the loading page rather than geometry.
  errors = errors.map((err) =>
    /Coefficient|Charge totale|Répartition/.test(err.message)
      ? { ...err, path: "/loads" }
      : err,
  );
  $("errors").innerHTML = errors
    .map(
      (err) =>
        `<p>${esc(err.message)} <a href="${err.path}" data-route>Corriger →</a></p>`,
    )
    .join("");
  $("btnCalculate").disabled = errors.length > 0;
  $("launchCalculation").disabled = errors.length > 0;
  $("inputSummary").textContent =
    `${input.siteClass} · ${$("soilType").selectedOptions[0]?.textContent} · Es = ${fmt(params.Es)} MPa · νs = ${fmt(params.nu)} · H = ${fmt(params.H)} m · ${input.geometry.B} × ${input.geometry.L} m · ${configuration.label()} · ${d === Infinity ? "rigide" : fmt(d) + " m"} · ${input.reportReference || "Voir la provenance des valeurs."}`;
  if (geometry) {
    p = params;
    const volume = $("concreteVolume");
    if (volume)
      volume.textContent =
        d === Infinity
          ? "Non défini (limite rigide)"
          : fmt(geometry.area * d) + " m³";
    for (const id of Object.keys(CELLS)) delete CELLS[id];
    Object.assign(CELLS, geometry.cells);
    LOADS.Actuel = { loads };
    for (const key of ["Modèle A", "Modèle B", "Modèle C"])
      LOADS[key] = { loads: mappedPreset(key, geometry) };
    appState.thickness = d === Infinity ? 999 : d;
    if (geometryChanged) {
      appState.customPoints = appState.customPoints.map((pt) =>
        pt
          ? {
              ...pt,
              x: Math.min(geometry.B, pt.x),
              y: Math.min(geometry.L, pt.y),
            }
          : null,
      );
      syncPointInputs();
    }
    for (let i = 1; i <= 3; i++) {
      $("inputX" + i).max = geometry.B;
      $("inputY" + i).max = geometry.L;
    }
    const r = loadResultants(loads, uniform, geometry),
      spread = loadResultants(loads, true, geometry);
    $("resultants").innerHTML = [
      ["Charge totale", fmt(r.total) + " kN"],
      ["Pression moyenne", fmt(r.total / geometry.area) + " kPa"],
      ["Moments Mx / My", `${fmt(r.Mx)} / ${fmt(r.My)} kN·m`],
      [
        "Excentricités ex / ey",
        r.total
          ? `${fmt(r.ex)} / ${fmt(r.ey)} m`
          : "Indéterminées (charge nulle)",
      ],
      [
        "Résultante X / Y",
        r.total ? `${fmt(r.xR)} / ${fmt(r.yR)} m` : "Indéterminée",
      ],
      ["Moments après étalement", `${fmt(spread.Mx)} / ${fmt(spread.My)} kN·m`],
      [
        "Écart de force après étalement",
        `${fmt(spread.total - r.total, 8)} kN`,
      ],
      [
        "Écart Mx / My après étalement",
        `${fmt(spread.Mx - r.Mx)} / ${fmt(spread.My - r.My)} kN·m`,
      ],
    ]
      .map(([a, b]) => `<div>${a}<strong>${b}</strong></div>`)
      .join("");
    const warnings = modelWarnings(params, loads, input.siteClass, uniform);
    if (params.Vs !== null && Number.isFinite(params.Vs)) {
      const v = params.Vs,
        expected = v >= 760 ? "S1" : v >= 360 ? "S2" : v >= 180 ? "S3" : "S4";
      if (input.siteClass !== expected && input.siteClass !== "S5")
        warnings.push(
          `Vs seule correspond à ${expected} : vérifier le profil et les autres essais.`,
        );
    }
    if (geometryChanged)
      warnings.push(
        "Géométrie modifiée : vérifier la nouvelle répartition et les points d’observation (coordonnées ramenées au domaine si nécessaire).",
      );
    $("warnings").innerHTML = warnings.map((w) => `<p>${esc(w)}</p>`).join("");
    $("raftSvg").hidden = false;
    renderRaftSchema();
  } else {
    $("raftSvg").hidden = true;
    $("resultants").textContent = "Géométrie à corriger.";
    $("warnings").textContent =
      "Aucun résultat calculable tant que la géométrie est invalide.";
  }
  store.updateInputs(input);
  if (geometryChanged) persistView();
  notifyPages();
  return errors.length === 0;
}
function updateComputationAndViews() {
  if (computed) {
    if (appState.graphMode === "shear") views.drawShearRuptureGraph();
    else if (appState.graphMode === "convergence")
      views.drawRigidConvergenceGraph();
    else views.drawSettlementGraph();
    views.renderShearTable();
  }
  persistView();
  notifyPages();
}
function calculate({ restore = false } = {}) {
  if (!refreshDraft()) return;
  try {
    extremes = engine.sampleExtremes(
      LOADS.Actuel.loads,
      actualD(appState.thickness),
      p,
      uniform,
      appState.resolution,
    );
    response = engine.rigidResponse(LOADS.Actuel.loads, p, uniform);
    if (
      ![
        response.Kz,
        response.s0,
        extremes.min.s,
        extremes.max.s,
        extremes.maxBeta,
      ].every(Number.isFinite)
    )
      throw Error(
        "Résultat non fini : réduire les valeurs et vérifier le domaine numérique.",
      );
    computed = true;
    $("geometryNotice").hidden = true;
    if (!restore) store.markCalculated({ response, extremes });
    $("resultsPanel").hidden = false;
    $("shearPanel").hidden = false;
    $("calculationSummary").hidden = false;
    $("calculationSummary").textContent =
      `${$("inputSummary").textContent} Kz = ${fmt(response.Kz)} kN/m ; Krx = ${fmt(response.Krx)} et Kry = ${fmt(response.Kry)} kN·m/rad ; s0 rigide = ${fmt(response.s0)} mm ; Krs = ${appState.thickness >= 100 ? "∞" : fmt(engine.getKrs(appState.thickness, p), 5)} ; η = ${fmt(engine.getAttenuationFactor(actualD(appState.thickness), p), 5)}. ${geometry.ids.length} cellules, ${geometry.interfaces.length} interfaces.`;
    $("calcStatusText").textContent = "Calcul à jour · résultats indicatifs.";
    renderRaftSchema();
    updateComputationAndViews();
  } catch (err) {
    computed = false;
    store.updateInputs({ ...store.getState().inputs });
    $("errors").textContent = err.message;
    $("calcStatusText").textContent =
      "Calcul interrompu — vérifier les paramètres.";
    notifyPages();
  }
}
function populateSoils(selectedId = null) {
  const site = $("siteClass").value;
  const previous = selectedId ?? $("soilType").value;
  const list = catalog.soils
    .filter((s) => s.potentialRpsClasses.includes(site))
    .sort((a, b) => {
      if (a.id === "custom") return -1;
      if (b.id === "custom") return 1;
      const aPrimary = Number(a.primaryRpsClass === site);
      const bPrimary = Number(b.primaryRpsClass === site);
      return bPrimary - aPrimary;
    });
  const extra =
    selectedId &&
    !list.some((s) => s.id === selectedId) &&
    catalog.soils.find((s) => s.id === selectedId);
  const options = list.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`);
  if (extra)
    options.push(
      `<option value="${extra.id}">${esc(extra.name)} (hors classe ${esc(site)})</option>`,
    );
  $("soilType").innerHTML = options.join("");
  $("soilType").value =
    list.some((s) => s.id === previous) || extra?.id === previous
      ? previous
      : "custom";
  showRps();
  applySoil();
}
function showRps() {
  const site = $("siteClass").value;
  document.querySelectorAll("#rpsSiteTable tr[data-rps-row]").forEach((row) => {
    row.classList.toggle("active", row.dataset.rpsRow === site);
  });
}
function applySoil(reference = false) {
  const s = catalog.soils.find((s) => s.id === $("soilType").value);
  $("soilConditions").textContent =
    s.conditions.join(" ") + " " + s.warnings.join(" ");
  $("parameterSources").replaceChildren();
  for (const [k, def] of Object.entries(catalog.parameterDefinitions)) {
    const a = s.parameters[k],
      input = $("soil-" + k),
      help = $("source-" + k);
    let value = a.typical;
    if (value === null && a.min !== null && a.max !== null)
      value = (a.min + a.max) / 2;
    input.value = value ?? "";
    let txt =
      a.min === null
        ? "Aucune valeur générique retenue ; rapport requis."
        : `Intervalle indicatif : ${fmt(a.min, 4)} à ${fmt(a.max, 4)} ${a.unit}. Valeur typique : non établie. Milieu d’intervalle proposé comme scénario, à vérifier.`;
    if (reference && ["Es", "nu", "H"].includes(k)) {
      input.value = engine.DEFAULTS[k];
      txt =
        "Cas initial fourni : valeur de démonstration, sans rapport géotechnique joint.";
    }
    help.textContent = txt + " " + a.conditions;
    input.dataset.origin = reference
      ? "Cas initial fourni"
      : a.source || "Rapport requis";
    if (a.source) {
      const ref = catalog.references[a.source],
        link = document.createElement("a");
      link.href = ref.url;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = ref.title;
      help.append(" Source : ", link);
    }
  }
  refreshDraft();
}
function syncPointInputs() {
  for (let i = 1; i <= 3; i++) {
    const pt = appState.customPoints[i - 1];
    $("inputX" + i).value = pt?.x ?? "";
    $("inputY" + i).value = pt?.y ?? "";
  }
}
async function init() {
  [catalog, rps] = await Promise.all(
    ["soils", "rps"].map(async (name) => {
      const r = await fetch("/data/" + name + ".json");
      if (!r.ok) throw Error("Catalogue indisponible");
      return r.json();
    }),
  );
  $("siteClass").innerHTML = rps.classes
    .map((s) => `<option value="${s.id}">${s.id} — ${s.name}</option>`)
    .join("");
  $("soilParameters").innerHTML = Object.entries(catalog.parameterDefinitions)
    .map(
      ([k, a]) =>
        `<div class="parameter-field ${a.usedByEngine ? "used" : ""}"><label for="soil-${k}">${esc(a.label)} (${a.unit})</label><input id="soil-${k}" type="number" step="any" min="0"><small id="source-${k}" hidden></small></div>`,
    )
    .join("");
  const initial = store.getState().inputs;
  $("siteClass").value = initial.siteClass;
  const initialSoil = catalog.soils.some((s) => s.id === initial.soilType)
    ? initial.soilType
    : "custom";
  populateSoils(initialSoil);
  for (const [k, value] of Object.entries(initial.soil)) {
    $("soil-" + k).value = value;
    const origin = initial.origins[k];
    if (origin) {
      $("soil-" + k).dataset.origin = origin.label;
      if (["Saisie manuelle", "Cas initial fourni"].includes(origin.label))
        $("source-" + k).textContent = origin.details;
    }
  }
  if (!store.restored && !Object.keys(initial.origins).length) applySoil(true);
  for (const [k, v] of Object.entries(initial.concrete)) $(k).value = v;
  $("thickness").value = initial.raft.thickness;
  $("thickness").disabled = initial.raft.rigid;
  $("reportReference").value = initial.reportReference;
  configuration = createConfiguration(initial, (changed) =>
    refreshDraft(changed),
  );
  $("parameters").addEventListener("submit", (event) => {
    event.preventDefault();
    calculate();
    if (computed && location.pathname === "/calculate")
      pages.router.navigate("/results");
  });
  $("siteClass").addEventListener("change", () => populateSoils());
  $("soilType").addEventListener("change", () => applySoil());
  $("referenceCase").addEventListener("click", () => {
    $("soilType").value = "custom";
    applySoil(true);
  });
  document.addEventListener("input", (event) => {
    const id = event.target.id;
    if (
      !id.startsWith("soil-") &&
      !["thickness", "Eb", "nub", "alpha", "reportReference"].includes(id)
    )
      return;
    if (id.startsWith("soil-")) {
      event.target.dataset.origin = "Saisie manuelle";
      $("source-" + id.slice(5)).textContent =
        "Saisie manuelle — " +
        ($("reportReference").value || "référence du rapport à préciser.");
    }
    if (id === "thickness")
      document
        .querySelectorAll("[data-thick]")
        .forEach((b) => b.classList.remove("active"));
    refreshDraft();
  });
  document.querySelectorAll("[data-thick]").forEach((btn) => {
    btn.classList.toggle(
      "active",
      initial.raft.rigid
        ? btn.dataset.thick === "999"
        : Number(btn.dataset.thick) === Number(initial.raft.thickness),
    );
    btn.addEventListener("click", () => {
      const d = Number(btn.dataset.thick);
      $("thickness").disabled = d >= 100;
      if (d < 100) $("thickness").value = d;
      document
        .querySelectorAll("[data-thick]")
        .forEach((b) => b.classList.toggle("active", b === btn));
      refreshDraft();
    });
  });
  document.querySelectorAll("[data-gmode]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.gmode === appState.graphMode);
    btn.addEventListener("click", () => {
      appState.graphMode = btn.dataset.gmode;
      document
        .querySelectorAll("[data-gmode]")
        .forEach((b) => b.classList.toggle("active", b === btn));
      updateComputationAndViews();
    });
  });
  $("btnReset").addEventListener("click", () => {
    store.reset();
    location.reload();
  });
  $("btnQuickReset")?.addEventListener("click", () => {
    try {
      localStorage.removeItem("radier-geotech.reportFileName");
    } catch {}
    store.reset();
    location.reload();
  });
  $("showComparison").checked = appState.showComparison;
  $("chkShowShearEdges").checked = appState.showShearEdges;
  $("showComparison").addEventListener("change", () => {
    appState.showComparison = $("showComparison").checked;
    updateComputationAndViews();
  });
  $("chkShowShearEdges").addEventListener("change", () => {
    appState.showShearEdges = $("chkShowShearEdges").checked;
    persistView();
    renderRaftSchema();
  });
  $("btnZoomY").querySelector("span").textContent = appState.zoomY
    ? "Vue 0–max"
    : "Zoom +";
  $("btnZoomY").addEventListener("click", () => {
    appState.zoomY = !appState.zoomY;
    $("btnZoomY").querySelector("span").textContent = appState.zoomY
      ? "Vue 0–max"
      : "Zoom +";
    updateComputationAndViews();
  });
  $("sampleResolution").value = appState.resolution;
  $("sampleResolution").addEventListener("change", () => {
    appState.resolution = Number($("sampleResolution").value);
    persistView();
    if (computed) calculate();
    else notifyPages();
  });
  $("btnExportPng").addEventListener("click", views.exportGraphAsPng);
  for (const id of ["btnFullRaft", "btnFullCurve"])
    $(id).addEventListener("click", () => {
      const card = $(id).closest(".card");
      card.classList.toggle("card-fullscreen");
      document.body.style.overflow = card.classList.contains("card-fullscreen")
        ? "hidden"
        : "";
    });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      document
        .querySelectorAll(".card-fullscreen")
        .forEach((c) => c.classList.remove("card-fullscreen"));
      document.body.style.overflow = "";
    }
  });
  $("raftSvg").addEventListener("click", (event) => {
    if (!geometry) return;
    if (document.body.dataset.route === "/loads") {
      openInlineLoadEditor(event);
      return;
    }
    if (document.body.dataset.route === "/geometry") return;
    handleRaftClick(event);
    persistView();
    notifyPages();
  });
  $("raftSvg").addEventListener("mousemove", (event) => {
    if (["/loads", "/geometry"].includes(document.body.dataset.route)) {
      $("hoverCrosshair").style.display = "none";
      return;
    }
    if (geometry) handleRaftMouseMove(event);
  });
  const inlineEditor = $("inlineLoadEditor");
  function showInlineEditorForCell(cellId, fallbackEvent = null) {
    if (!cellId || !geometry?.cells?.[cellId]) return;
    const container = $("raftSvg").closest(".schema-container");
    const targetEl =
      $("raftSvg").querySelector(`.raft-load-value[data-cell-id="${cellId}"]`) ||
      fallbackEvent?.target?.closest("[data-cell-id]");
    const cRect = container.getBoundingClientRect();
    const tRect = targetEl
      ? targetEl.getBoundingClientRect()
      : {
          left: fallbackEvent?.clientX ?? cRect.left + cRect.width / 2,
          top: fallbackEvent?.clientY ?? cRect.top + cRect.height / 2,
          width: 0,
          height: 0,
        };
    const current = LOADS.Actuel?.loads?.[cellId];
    inlineEditor.dataset.cellId = cellId;
    inlineEditor.value = Number.isFinite(current) ? String(current) : "0";
    inlineEditor.style.left = `${Math.max(8, Math.min(cRect.width - 96, tRect.left - cRect.left + tRect.width / 2 - 44))}px`;
    inlineEditor.style.top = `${Math.max(8, Math.min(cRect.height - 36, tRect.top - cRect.top + tRect.height / 2 - 15))}px`;
    inlineEditor.hidden = false;
    inlineEditor.focus();
    inlineEditor.select();
  }
  function commitInlineLoad(advance = 0) {
    const id = inlineEditor.dataset.cellId;
    if (!id || inlineEditor.hidden) return;
    const raw = inlineEditor.value.trim();
    const num = Number(raw);
    inlineEditor.hidden = true;
    delete inlineEditor.dataset.cellId;
    if (raw !== "" && Number.isFinite(num) && num >= 0) {
      configuration.setCellLoad(id, raw);
      notifyPages();
    }
    if (advance !== 0 && geometry?.ids?.length) {
      const nextIdx = geometry.ids.indexOf(id) + advance;
      if (nextIdx >= 0 && nextIdx < geometry.ids.length) {
        showInlineEditorForCell(geometry.ids[nextIdx]);
      }
    }
  }
  inlineEditor.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitInlineLoad(1);
    } else if (event.key === "Tab") {
      event.preventDefault();
      commitInlineLoad(event.shiftKey ? -1 : 1);
    } else if (event.key === "Escape") {
      inlineEditor.hidden = true;
      delete inlineEditor.dataset.cellId;
    }
  });
  inlineEditor.addEventListener("blur", () => commitInlineLoad(0));
  function openInlineLoadEditor(event) {
    let cellId = event.target.closest("[data-cell-id]")?.dataset.cellId;
    if (!cellId) {
      const pt = getRaftCoordsFromEvent(event);
      cellId = geometry.ids.find((id) => {
        const c = geometry.cells[id];
        return pt.x >= c.x0 && pt.x <= c.x1 && pt.y >= c.y0 && pt.y <= c.y1;
      });
    }
    showInlineEditorForCell(cellId, event);
  }
  $("raftSvg").addEventListener("mouseleave", () => {
    $("hoverCrosshair").style.display = "none";
  });
  for (let i = 1; i <= 3; i++) {
    $("cardPt" + i).addEventListener("click", () =>
      setActiveTargetCard(Math.min(i - 1, appState.placedCount), true),
    );
    for (const a of ["X", "Y"])
      $("input" + a + i).addEventListener("input", () => {
        const x = readNumber($("inputX" + i)),
          y = readNumber($("inputY" + i));
        if (
          !geometry ||
          !Number.isFinite(x) ||
          !Number.isFinite(y) ||
          x < 0 ||
          x > geometry.B ||
          y < 0 ||
          y > geometry.L
        ) {
          $("calcStatusText").textContent =
            "Coordonnées des points hors du radier.";
          return;
        }
        for (let j = 0; j < i; j++)
          if (!appState.customPoints[j])
            appState.customPoints[j] = { x: 0, y: 0, name: "Point " + (j + 1) };
        appState.customPoints[i - 1] = { x, y, name: "Point " + i };
        appState.placedCount = Math.max(i, appState.placedCount);
        renderRaftSchema();
        updateComputationAndViews();
      });
  }
  syncPointInputs();
  setActiveTargetCard(appState.activePointIndex, appState.manualTargetSelected);
  const wasCurrent = calculationIsCurrent(store.getState());
  hydrated = true;
  refreshDraft();
  pages = mountPages({ store, catalog, rps, getContext, selectMaterial });
  document
    .querySelectorAll(
      "#page-soil input,#page-soil select,#page-geometry input,#page-loads input,#page-loads select",
    )
    .forEach((el) => el.setAttribute("form", "parameters"));
  if (
    (!store.restored && !store.notice) ||
    (wasCurrent && calculationIsCurrent(store.getState()))
  )
    calculate({ restore: wasCurrent });
  if (store.notice) {
    $("storageNotice").hidden = false;
    $("storageNotice").textContent = store.notice;
  }
  store.save();
}
function setActiveTargetCard(idx, isManual = false) {
  appState.activePointIndex = idx;
  appState.manualTargetSelected = isManual;
  persistView();
  const pointCards = [
    document.getElementById("cardPt1"),
    document.getElementById("cardPt2"),
    document.getElementById("cardPt3"),
  ].filter(Boolean);
  pointCards.forEach((c, i) => {
    const statusSpan = c.querySelector(".point-card-title span:last-child");
    if (i === idx) {
      c.classList.add("active-target");
      statusSpan.textContent = "● ACTIF POUR CLIC";
      statusSpan.style.color = "#b45309";
    } else {
      c.classList.remove("active-target");
      if (i < appState.placedCount) {
        statusSpan.textContent = "Placé (cliquer pour modifier)";
      } else {
        statusSpan.textContent = "En attente";
      }
      statusSpan.style.color = "var(--text-muted)";
    }
  });
}

function resetPoints() {
  appState.placedCount = 0;
  appState.customPoints = [null, null, null];
  for (let i = 1; i <= 3; i++) {
    const ex = document.getElementById(`inputX${i}`),
      ey = document.getElementById(`inputY${i}`);
    if (ex) ex.value = "";
    if (ey) ey.value = "";
  }
  setActiveTargetCard(0, false);
  renderRaftSchema();
  updateComputationAndViews();
}

/* =========================================================================
       5. GESTION DU CLIC LIBRE SUR LE RADIER (TRANSFORMATION EXACTE DES COORDONNÉES)
       ========================================================================= */
function getRaftCoordsFromEvent(evt) {
  const svg = document.getElementById("raftSvg");
  const viewport = document.getElementById("raftViewport");
  const pt = svg.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  const svgP = pt.matrixTransform(viewport.getScreenCTM().inverse());

  const scale = Number(svg.dataset.scale);
  let x_m = Math.max(0, Math.min(geometry.B, svgP.x / scale));
  let y_m = Math.max(0, Math.min(geometry.L, geometry.L - svgP.y / scale));

  return {
    x: Math.round(x_m * 100) / 100,
    y: Math.round(y_m * 100) / 100,
    svgX: svgP.x,
    svgY: svgP.y,
  };
}

function handleRaftMouseMove(evt) {
  const coords = getRaftCoordsFromEvent(evt);
  const crosshair = document.getElementById("hoverCrosshair");

  crosshair.style.display = "block";
  crosshair.setAttribute(
    "transform",
    `translate(${coords.x * Number($("raftSvg").dataset.scale)}, ${(geometry.L - coords.y) * Number($("raftSvg").dataset.scale)})`,
  );
}

function handleRaftClick(evt) {
  const coords = getRaftCoordsFromEvent(evt);

  // Si les 3 points étaient déjà tracés et qu'on clique librement sur le radier,
  // on démarre une nouvelle coupe à partir du Point 1 (1 -> 2 -> 3)
  if (appState.placedCount === 3 && !appState.manualTargetSelected) {
    appState.customPoints = [
      { x: coords.x, y: coords.y, name: "Point 1" },
      null,
      null,
    ];
    appState.placedCount = 1;
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
    };
    setVal("inputX1", coords.x.toFixed(2));
    setVal("inputY1", coords.y.toFixed(2));
    setVal("inputX2", "");
    setVal("inputY2", "");
    setVal("inputX3", "");
    setVal("inputY3", "");

    setActiveTargetCard(1, false);
    renderRaftSchema();
    updateComputationAndViews();
    return;
  }

  const idx = appState.activePointIndex;

  // Mise à jour du point ciblé
  appState.customPoints[idx] = {
    x: coords.x,
    y: coords.y,
    name: `Point ${idx + 1}`,
  };
  appState.placedCount = Math.max(appState.placedCount, idx + 1);

  // Synchronisation des inputs (si présents)
  const ex = document.getElementById(`inputX${idx + 1}`),
    ey = document.getElementById(`inputY${idx + 1}`);
  if (ex) ex.value = coords.x.toFixed(2);
  if (ey) ey.value = coords.y.toFixed(2);

  // Passage automatique au point suivant (1 -> 2 -> 3)
  const nextIdx = (idx + 1) % 3;
  setActiveTargetCard(nextIdx, false);

  renderRaftSchema();
  updateComputationAndViews();
}

function selectMaterial(id) {
  if (!catalog.soils.some((s) => s.id === id)) return;
  populateSoils(id);
}
function getContext() {
  return {
    project: store.getState(),
    catalog,
    rps,
    params: p,
    geometry,
    loads: LOADS.Actuel?.loads || {},
    computed,
    uniform,
    thickness: actualD(appState.thickness),
    response,
    extremes,
    errors,
    loadingLabel: configuration?.label(),
    loadPressures: geometry
      ? Object.fromEntries(
          geometry.ids.map((id) => [
            id,
            $("pressure-" + id)?.textContent || "",
          ]),
        )
      : {},
    rows: computed
      ? computeInterfaceShearRows("Actuel", appState.thickness)
      : [],
    points: computed
      ? appState.customPoints
          .slice(0, appState.placedCount)
          .filter(Boolean)
          .map((pt) => ({
            ...pt,
            settlement: calculateRealSettlement(
              "Actuel",
              pt.x,
              pt.y,
              appState.thickness,
            ),
          }))
      : [],
  };
}
init().catch((error) => {
  $("errors").textContent = "Initialisation impossible : " + error.message;
  $("btnCalculate").disabled = true;
  console.error(error);
});
