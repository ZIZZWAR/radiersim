import { buildGeometry, regularAxis, axisLabel } from "./geometry.js";
import {
  mappedPreset,
  uniformLoads,
  distributeTotal,
  distributionWeights,
  mirrorLoads,
} from "./loading.js";
import { escapeHTML as e, format as f } from "./report.js";
const $ = (id) => document.getElementById(id);
const number = (v) => (v === "" ? NaN : Number(v));
const dict = () => ({});
const input = (id, label, value, disabled = false) =>
  `<label for="${id}">${e(label)}<input type="number" step="any" min="0" id="${id}" value="${e(value)}" ${disabled ? "disabled" : ""}></label>`;
/** Geometry and loading adapter. Invalid draft strings are preserved independently of the last valid preview. */
export function createConfiguration(initial, onChange) {
  let spec = structuredClone(initial.geometry),
    loading = structuredClone(initial.loading),
    geometry = null,
    error = "",
    loadError = "";
  function build() {
    try {
      geometry = buildGeometry(spec);
      error = "";
    } catch (err) {
      geometry = null;
      error = err.message;
    }
    return geometry;
  }
  function syncAxes() {
    if (document.activeElement?.id !== "axisCoordsX")
      $("axisCoordsX").value = spec.x.join("; ");
    if (document.activeElement?.id !== "axisCoordsY")
      $("axisCoordsY").value = spec.y.join("; ");
    for (const a of ["X", "Y"]) {
      const arr = spec[a.toLowerCase()];
      if (document.activeElement?.id !== "axisGaps" + a)
        $("axisGaps" + a).value = arr
          .slice(1)
          .map((v, i) => Number(v) - Number(arr[i]))
          .join("; ");
    }
    $("customAxes").hidden = spec.mode !== "custom";
    if (spec.mode === "custom") {
      for (const [axis, dim] of [
        ["X", "B"],
        ["Y", "L"],
      ]) {
        const arr = spec[axis.toLowerCase()];
        for (const [suffix, value] of [
          ["0", arr[0]],
          ["1", Number(spec[dim]) - Number(arr.at(-1))],
        ]) {
          const key = "margin" + axis + suffix;
          if (document.activeElement !== $("geo-" + key)) {
            spec[key] = Number.isFinite(Number(value)) ? String(value) : "";
            $("geo-" + key).value = spec[key];
          }
        }
      }
    }
    for (const key of ["marginX0", "marginX1", "marginY0", "marginY1"]) {
      const single =
        spec.mode === "regular" &&
        Number(spec[key.includes("X") ? "nx" : "ny"]) === 1;
      $("geo-" + key).disabled = single;
      if (single) $("geo-" + key).value = spec[key];
    }
  }
  function notice(text) {
    $("geometryNotice").hidden = false;
    $("geometryNotice").textContent = text;
  }
  function renderGeometry() {
    const g = geometry;
    $("geometrySummary").innerHTML = g
      ? [
          ["Surface", f(g.area) + " m²"],
          ["Périmètre", f(g.perimeter) + " m"],
          ["Volume de béton", '<span id="concreteVolume">—</span>'],
          ["Centre", `(${f(g.B / 2)} ; ${f(g.L / 2)}) m`],
          [
            "Maillage",
            `${g.ids.length} cellules · ${g.interfaces.length} interfaces`,
          ],
        ]
          .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)
          .join("")
      : "";
    $("pointCoordinates").innerHTML = g
      ? `<table><thead><tr><th>Point</th><th>X (m)</th><th>Y (m)</th><th>Surface (m²)</th></tr></thead><tbody>${g.ids
          .map((id) => {
            const c = g.cells[id];
            return `<tr><th>${id}</th><td>${input("point-x-" + id, "X " + id, c.cx)}</td><td>${input("point-y-" + id, "Y " + id, c.cy)}</td><td>${f(c.area)}</td></tr>`;
          })
          .join("")}</tbody></table>`
      : "";
    syncAxes();
  }
  function resolve() {
    loadError = "";
    if (!geometry) return {};
    const g = geometry;
    try {
      if (loading.entry === "total") {
        if (
          loading.distribution === "eccentric" &&
          (!Number.isFinite(number(loading.eccentricity)) ||
            Math.abs(number(loading.eccentricity)) > 10)
        )
          throw Error(
            "Répartition excentrée : gradient compris entre −10 et 10.",
          );
        if (
          loading.distribution === "custom" &&
          g.ids.some((id) => loading.coefficients[id] === "")
        )
          throw Error(
            "Coefficients de répartition : compléter toutes les valeurs.",
          );
        const weights = distributionWeights(
          loading.distribution,
          g,
          Object.fromEntries(
            g.ids.map((id) => [id, loading.coefficients[id] ?? "1"]),
          ),
          number(loading.eccentricity),
        );
        if (loading.distribution === "symmetric" && !symmetricGeometry(g))
          throw Error(
            "Répartition symétrique : rendre les axes et points symétriques dans la page Géométrie, ou choisir des coefficients personnalisés.",
          );
        return distributeTotal(number(loading.total), weights, g);
      }
      if (loading.mode.startsWith("preset-"))
        return mappedPreset("Modèle " + loading.mode.slice(-1), g);
      if (loading.mode === "symmetric" && !symmetricGeometry(g))
        throw Error(
          "Répartition symétrique : rendre la géométrie symétrique ou choisir des forces personnalisées.",
        );
      if (loading.mode === "uniform")
        return uniformLoads(number(loading.uniformPressure), g);
      return Object.fromEntries(
        g.ids.map((id) => [id, number(loading.loads[id] ?? "")]),
      );
    } catch (err) {
      loadError = err.message;
      return Object.fromEntries(g.ids.map((id) => [id, NaN]));
    }
  }
  function symmetricGeometry(g) {
    return g.ids.every((id) => {
      const c = g.cells[id],
        mirror = g.cells[axisLabel(g.nx - 1 - c.col) + (g.ny - c.row)];
      return (
        Math.abs(c.cx + mirror.cx - g.B) < 1e-6 &&
        Math.abs(c.cy + mirror.cy - g.L) < 1e-6
      );
    });
  }
  function renderLoads() {
    const g = geometry,
      individual = loading.entry === "individual";
    $("individualLoading").hidden = !individual;
    $("totalLoading").hidden = individual;
    $("uniformField").hidden = loading.mode !== "uniform";
    $("axisFields").hidden = loading.mode !== "asymmetric" || !individual;
    if (!g) {
      $("loadTable").innerHTML =
        "<caption>Corriger la géométrie pour configurer les charges.</caption>";
      $("axisFields").innerHTML = "";
      return;
    }
    const loads = resolve(),
      coefficient =
        loading.entry === "total" && loading.distribution === "custom";
    const disabled =
      !individual ||
      loading.mode.startsWith("preset-") ||
      loading.mode === "uniform" ||
      loading.mode === "asymmetric";
    $("axisFields").innerHTML = Array.from({ length: g.nx }, (_, i) => {
      const a = axisLabel(i);
      return input(
        "axis-" + a,
        "Axe " + a + " · kN par point",
        loading.axes[a] ?? "0",
      );
    }).join("");
    $("loadTable").innerHTML =
      `<caption>${g.nx} × ${g.ny} points · charges nettes en kN · poids propre non ajouté</caption><thead><tr><th>Rangée</th>${Array.from({ length: g.nx }, (_, i) => `<th>${axisLabel(i)}</th>`).join("")}</tr></thead><tbody>${Array.from(
        { length: g.ny },
        (_, row) =>
          `<tr><th>${row + 1}</th>${Array.from({ length: g.nx }, (_, col) => {
            const id = axisLabel(col) + (row + 1);
            return `<td>${input("load-" + id, "P " + id, Number.isFinite(loads[id]) ? loads[id] : "", disabled)}<small id="pressure-${id}">q = ${f(loads[id] / g.cells[id].area)} kPa</small>${coefficient ? input("weight-" + id, "Coefficient " + id, loading.coefficients[id] ?? "1") : ""}</td>`;
          }).join("")}</tr>`,
      ).join("")}</tbody>`;
    $("loadHelp").textContent = loading.mode.startsWith("preset-")
      ? g.isDemo
        ? "Exemple original : neuf charges positives conservées."
        : "Adaptation explicite : coefficients A/B/C interpolés bilinéairement sur les indices normalisés des axes, puis normalisés à la charge totale de l’exemple (A/B : 9 000 kN ; C : 9 680 kN)."
      : "Le mode total normalise les coefficients. Le mode individuel additionne les forces aux coordonnées d’application ; uniforme représente une pression sur les cellules. Symétrique lie les indices par miroir ; vérifier aussi la symétrie de la géométrie.";
  }
  function updateOutputs() {
    const loads = resolve();
    if (!geometry) return;
    for (const id of geometry.ids) {
      const el = $("load-" + id);
      if (el && el !== document.activeElement)
        el.value = Number.isFinite(loads[id]) ? loads[id] : "";
      const pressure = $("pressure-" + id);
      if (pressure)
        pressure.textContent =
          "q = " + f(loads[id] / geometry.cells[id].area) + " kPa";
    }
  }
  function capture() {
    return {
      geometry: structuredClone(spec),
      loading: structuredClone(loading),
    };
  }
  function geometryChanged(rebuildAxes = false) {
    if (
      rebuildAxes &&
      Number.isInteger(Number(spec.nx)) &&
      Number(spec.nx) >= 1 &&
      Number(spec.nx) <= 16 &&
      Number.isInteger(Number(spec.ny)) &&
      Number(spec.ny) >= 1 &&
      Number(spec.ny) <= 16
    ) {
      spec.x = regularAxis(
        Number(spec.B),
        Number(spec.nx),
        Number(spec.marginX0),
        Number(spec.marginX1),
      );
      spec.y = regularAxis(
        Number(spec.L),
        Number(spec.ny),
        Number(spec.marginY0),
        Number(spec.marginY1),
      );
    }
    spec.points = {};
    if (spec.mode === "regular") {
      if (Number(spec.nx) === 1) {
        spec.marginX0 = Number(spec.B) / 2;
        spec.marginX1 = Number(spec.B) / 2;
      }
      if (Number(spec.ny) === 1) {
        spec.marginY0 = Number(spec.L) / 2;
        spec.marginY1 = Number(spec.L) / 2;
      }
    }
    build();
    if (loading.entry === "individual") {
      loading.mode = "custom";
      loading.loads = Object.fromEntries(
        (geometry?.ids || []).map((id) => [id, "0"]),
      );
      $("loadMode").value = "custom";
    } else {
      loading.coefficients = Object.fromEntries(
        (geometry?.ids || []).map((id) => [id, "1"]),
      );
      notice(
        "Géométrie modifiée : N est conservé et redistribué. Les coefficients personnalisés sont remis à 1 ; vérifier la nouvelle répartition. Les déplacements avancés des points sont réinitialisés sur les axes.",
      );
    }
    renderGeometry();
    renderLoads();
    onChange(true);
  }
  // Shared controls remain stable; only the dynamic tables are regenerated.
  function applyEqualMesh() {
    const nx = Number(spec.nx),
      ny = Number(spec.ny),
      B = Number(spec.B),
      L = Number(spec.L);
    if (
      !Number.isInteger(nx) ||
      !Number.isInteger(ny) ||
      nx < 1 ||
      ny < 1 ||
      nx > 16 ||
      ny > 16 ||
      !(B > 0) ||
      !(L > 0)
    )
      return false;
    spec.mode = "regular";
    spec.marginX0 = B / (2 * nx);
    spec.marginX1 = B / (2 * nx);
    spec.marginY0 = L / (2 * ny);
    spec.marginY1 = L / (2 * ny);
    for (const k of ["nx", "ny", "mode", "marginX0", "marginX1", "marginY0", "marginY1"])
      $("geo-" + k).value = spec[k];
    $("geo-cells-x").value = spec.nx;
    $("geo-cells-y").value = spec.ny;
    geometryChanged(true);
    return true;
  }
  $("geo-cells-x").value = spec.nx;
  $("geo-cells-y").value = spec.ny;
  for (const [cellId, axisKey] of [
    ["geo-cells-x", "nx"],
    ["geo-cells-y", "ny"],
  ]) {
    $(cellId).addEventListener("input", () => {
      spec[axisKey] = $(cellId).value;
      $("geo-" + axisKey).value = spec[axisKey];
      if (!applyEqualMesh()) geometryChanged(true);
    });
  }
  for (const key of [
    "B",
    "L",
    "nx",
    "ny",
    "mode",
    "marginX0",
    "marginX1",
    "marginY0",
    "marginY1",
  ]) {
    const el = $("geo-" + key);
    el.value = spec[key];
    el.addEventListener(key === "mode" ? "change" : "input", () => {
      spec[key] = el.value;
      if (key === "nx") $("geo-cells-x").value = el.value;
      if (key === "ny") $("geo-cells-y").value = el.value;
      if (["B", "L"].includes(key) && !$("axesDetails")?.open && applyEqualMesh())
        return;
      if (spec.mode === "custom" && key.startsWith("margin")) {
        const axis = key[6].toLowerCase(),
          end = key.endsWith("1"),
          dim = axis === "x" ? "B" : "L";
        const coords = [...spec[axis]];
        coords[end ? coords.length - 1 : 0] = end
          ? String(Number(spec[dim]) - number(el.value))
          : el.value;
        spec[axis] = coords;
      }
      geometryChanged(["nx", "ny"].includes(key));
    });
  }
  for (const axis of ["X", "Y"])
    for (const type of ["Coords", "Gaps"])
      $("axis" + type + axis).addEventListener("input", (event) => {
        const arr = event.target.value.split(";").map((v) => v.trim());
        if (type === "Coords") spec[axis.toLowerCase()] = arr;
        else {
          const coords = [number(spec["margin" + axis + "0"])];
          for (const gap of arr) coords.push(coords.at(-1) + number(gap));
          spec[axis.toLowerCase()] = coords.map((v) =>
            Number.isFinite(v) ? String(v) : "",
          );
        }
        geometryChanged();
      });
  $("pointCoordinates").addEventListener("input", (event) => {
    const m = event.target.id.match(/^point-([xy])-(.+)$/);
    if (!m) return;
    const [_, axis, id] = m;
    if (!spec.points[id]) {
      if (!geometry) return;
      spec.points[id] = {
        x: String(geometry.cells[id].cx),
        y: String(geometry.cells[id].cy),
      };
    }
    spec.points[id][axis] = event.target.value;
    build();
    notice(
      "Coordonnées modifiées : cellules définies par les axes inchangées ; moments des points et des pressions comparés séparément.",
    );
    onChange(true);
  });
  $("loadingEditor").innerHTML =
    `<label for="loadEntry">Mode principal de saisie</label><select id="loadEntry"><option value="individual">Forces individuelles · somme automatique</option><option value="total">Charge totale N · répartition normalisée</option></select><div id="totalLoading">${input("totalLoad", "Charge totale N (kN)", loading.total)}<label for="totalDistribution">Répartition de N</label><select id="totalDistribution"><option value="uniform">Uniformément répartie · proportionnelle aux surfaces</option><option value="symmetric">Symétrique · renforcement central</option><option value="asymmetric">Dissymétrique · gradient X positif</option><option value="eccentric">Excentrée · gradient exponentiel X</option><option value="custom">Coefficients personnalisés normalisés</option></select>${input("eccentricityFactor", "Gradient excentré (−10 à 10)", loading.eccentricity)}</div><div id="individualLoading"><label for="loadMode">Mode / exemple de chargement</label><select id="loadMode"><option value="preset-A">Modèle A · exemple de démonstration</option><option value="preset-B">Modèle B · exemple dissymétrique</option><option value="preset-C">Modèle C · exemple excentré</option><option value="uniform">Pression uniforme</option><option value="symmetric">Symétrique · indices liés par miroir</option><option value="asymmetric">Dissymétrique · charge par axe</option><option value="eccentric">Excentré · forces individuelles libres</option><option value="custom">Personnalisé · forces individuelles libres</option></select><div id="uniformField">${input("uniformPressure", "Pression uniforme (kPa)", loading.uniformPressure)}</div><div id="axisFields" class="parameter-grid"></div></div><p id="loadHelp" class="small"></p><p class="notice">Poids propre non ajouté automatiquement. Indiquer dans la note si vos charges nettes l’incluent. Les grandes forces ne constituent pas une justification de portance.</p><label for="selfWeightNote">Convention de poids propre / combinaisons<textarea id="selfWeightNote" rows="2" placeholder="Ex. charges nettes ELS, poids propre inclus…"></textarea></label><div class="material-actions"><button id="copyLoads" class="btn-secondary" type="button">Copier la répartition</button><button id="pasteLoads" class="btn-secondary" type="button">Coller la répartition</button><button id="clearLoads" class="btn-secondary" type="button">Remettre à zéro</button></div><details><summary>Importer / exporter les valeurs</summary><p class="small">Une ligne par point : identifiant ; charge en kN. Le collage remplace toutes les forces ; identifiants et valeurs sont contrôlés.</p><textarea id="loadTransfer" rows="4" aria-label="Charges à copier ou coller"></textarea><p id="transferStatus" class="small" role="status"></p></details><div class="table-scroll"><table id="loadTable"></table></div>`;
  for (const [id, key] of [
    ["loadEntry", "entry"],
    ["loadMode", "mode"],
    ["totalLoad", "total"],
    ["totalDistribution", "distribution"],
    ["uniformPressure", "uniformPressure"],
    ["eccentricityFactor", "eccentricity"],
    ["selfWeightNote", "selfWeightNote"],
  ]) {
    const el = $(id);
    el.value = loading[key] ?? "";
    if (id === "eccentricityFactor") {
      el.min = -10;
      el.max = 10;
    }
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
      loading[key] = el.value;
      if (key === "entry" && loading.entry === "total" && geometry)
        loading.coefficients = Object.fromEntries(
          geometry.ids.map((id) => [id, loading.coefficients[id] ?? "1"]),
        );
      if (key === "mode" && geometry) {
        if (loading.mode.startsWith("preset-"))
          loading.loads = Object.fromEntries(
            Object.entries(
              mappedPreset("Modèle " + loading.mode.slice(-1), geometry),
            ).map(([id, v]) => [id, String(v)]),
          );
        if (loading.mode === "symmetric") {
          for (const id of geometry.ids) {
            const c = geometry.cells[id];
            if (
              c.col <= (geometry.nx - 1) / 2 &&
              c.row <= (geometry.ny - 1) / 2
            )
              loading.loads = mirrorLoads(
                loading.loads,
                id,
                loading.loads[id] ?? "0",
                geometry,
              );
          }
        }
        if (loading.mode === "asymmetric")
          for (const id of geometry.ids)
            loading.loads[id] =
              loading.axes[axisLabel(geometry.cells[id].col)] ?? "0";
      }
      if (["entry", "mode", "distribution"].includes(key)) renderLoads();
      else updateOutputs();
      onChange(false);
    });
  }
  $("loadTable").addEventListener("input", (event) => {
    const id = event.target.id;
    if (id.startsWith("weight-")) {
      loading.coefficients[id.slice(7)] = event.target.value;
      updateOutputs();
    } else if (id.startsWith("load-")) {
      const k = id.slice(5);
      loading.loads[k] = event.target.value;
      if (loading.mode === "symmetric")
        loading.loads = mirrorLoads(
          loading.loads,
          k,
          event.target.value,
          geometry,
        );
      updateOutputs();
    }
    onChange(false);
  });
  $("axisFields").addEventListener("input", (event) => {
    const a = event.target.id.slice(5);
    loading.axes[a] = event.target.value;
    for (const id of geometry.ids)
      if (axisLabel(geometry.cells[id].col) === a)
        loading.loads[id] = event.target.value;
    updateOutputs();
    onChange(false);
  });
  $("copyLoads").addEventListener("click", async () => {
    const loads = resolve();
    $("loadTransfer").value = Object.entries(loads)
      .map(([id, v]) => id + ";" + v)
      .join("\n");
    $("loadTransfer").closest("details").open = true;
    $("transferStatus").textContent =
      "Répartition copiée dans la zone de transfert. Sélectionner le texte pour le copier ailleurs.";
    try {
      await navigator.clipboard.writeText($("loadTransfer").value);
      $("transferStatus").textContent =
        "Répartition copiée dans le presse-papiers et la zone de transfert.";
    } catch {}
  });
  $("pasteLoads").addEventListener("click", () => {
    try {
      if (!geometry) throw Error("Corriger la géométrie.");
      const entries = $("loadTransfer")
        .value.trim()
        .split("\n")
        .map((row) => row.split(";").map((x) => x.trim()));
      const values = Object.fromEntries(entries);
      if (
        entries.some((row) => row.length !== 2) ||
        entries.length !== geometry.ids.length ||
        new Set(entries.map((a) => a[0])).size !== geometry.ids.length ||
        geometry.ids.some(
          (id) =>
            !Object.hasOwn(values, id) ||
            values[id] === "" ||
            !Number.isFinite(Number(values[id])) ||
            Number(values[id]) < 0,
        )
      )
        throw Error(
          "Une charge positive ou nulle est requise pour chaque identifiant, sans doublon.",
        );
      loading.entry = "individual";
      loading.mode = "custom";
      loading.loads = values;
      $("loadEntry").value = "individual";
      $("loadMode").value = "custom";
      renderLoads();
      $("transferStatus").textContent =
        "Charges importées. Vérifier puis recalculer.";
      onChange(false);
    } catch (err) {
      $("transferStatus").textContent = err.message;
    }
  });
  $("clearLoads").addEventListener("click", () => {
    loading.entry = "individual";
    loading.mode = "custom";
    loading.loads = Object.fromEntries(
      (geometry?.ids || []).map((id) => [id, "0"]),
    );
    $("loadEntry").value = "individual";
    $("loadMode").value = "custom";
    renderLoads();
    onChange(false);
  });
  build();
  renderGeometry();
  renderLoads();
  function setCellLoad(id, value) {
    if (!geometry || !geometry.cells[id]) return;
    loading.entry = "individual";
    loading.mode = "custom";
    loading.loads[id] = String(value);
    $("loadEntry").value = "individual";
    $("loadMode").value = "custom";
    renderLoads();
    onChange(false);
  }
  return {
    capture,
    getGeometry: () => geometry,
    getErrors: () => [error, loadError].filter(Boolean),
    resolve,
    refreshOutputs: updateOutputs,
    isUniform: () =>
      loading.entry === "total"
        ? loading.distribution === "uniform"
        : loading.mode === "uniform",
    label: () =>
      loading.entry === "total"
        ? "Charge totale · " +
          $("totalDistribution").selectedOptions[0].textContent
        : $("loadMode").selectedOptions[0].textContent,
    setCellLoad,
  };
}
