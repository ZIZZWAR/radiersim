import { createRouter } from "./router.js";
import { escapeHTML as e, format as f, renderReport } from "./report.js";

const $ = (id) => document.getElementById(id);
const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Presentation and routing only. Scientific values come from the existing controller. */
export function mountPages({ store, catalog, getContext, selectMaterial }) {
  const parking = $("componentParking"),
    plan = $("planCard");
  const observation = document.querySelector(".observation-card");
  const loadSummary = document.querySelector(".load-summary");
  let activePath = "";
  const mobile = matchMedia("(max-width: 850px)");
  function closeMenu() {
    document.body.classList.remove("menu-open");
    syncSidebar();
  }
  function syncSidebar() {
    const collapsed = store.getState().ui.sidebarCollapsed;
    document.body.classList.toggle("sidebar-collapsed", collapsed);
    const expanded = mobile.matches
      ? document.body.classList.contains("menu-open")
      : !collapsed;
    $("toggleSidebar").setAttribute("aria-expanded", String(expanded));
    $("toggleSidebar").setAttribute(
      "aria-label",
      expanded ? "Rétracter le menu" : "Ouvrir le menu",
    );
    $("sidebarBackdrop").hidden = !mobile.matches || !expanded;
    // Hidden mobile links must not stay in the keyboard tab order.
    $("mainSidebar").inert = mobile.matches && !expanded;
  }
  $("toggleSidebar").addEventListener("click", () => {
    if (mobile.matches) {
      document.body.classList.toggle("menu-open");
      syncSidebar();
    } else
      store.updateUI({
        sidebarCollapsed: !store.getState().ui.sidebarCollapsed,
      });
  });
  $("sidebarBackdrop").addEventListener("click", closeMenu);
  mobile.addEventListener("change", closeMenu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
  const router = createRouter((route) => {
    activePath = route.path;
    document
      .querySelectorAll(".card-fullscreen")
      .forEach((c) => c.classList.remove("card-fullscreen"));
    document.body.style.overflow = "";
    parking.append(plan, observation);
    observation.append(loadSummary);
    const planSlot = document.querySelector(
      `[data-slot="${{ "/geometry": "geometry", "/loads": "loads", "/results": "results" }[route.path]}-plan"]`,
    );
    if (planSlot) planSlot.append(plan);
    if (route.path === "/loads")
      document.querySelector('[data-slot="loads-summary"]').append(loadSummary);
    if (route.path === "/results")
      document
        .querySelector('[data-slot="results-observation"]')
        .append(observation);
    closeMenu();
    refresh();
  });
  $("projectName").addEventListener("input", (event) =>
    store.updateName(event.target.value),
  );
  const REPORT_FILENAME_KEY = "radier-geotech.reportFileName";
  function defaultReportFileName(project) {
    const slug = (project?.name || "Projet")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\\/:*?"<>|]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 40) || "Projet";
    const rev = project?.revision ?? 0;
    const date = new Date().toISOString().slice(0, 10);
    return `NoteCalcul_${slug}_Rev${rev}_${date}`;
  }
  function sanitizeReportFileName(raw, project) {
    let cleaned = String(raw ?? "")
      .replace(/[\\/:*?"<>|]/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .replace(/\.pdf$/i, "")
      .slice(0, 100)
      .replace(/\.+$/, "");
    return cleaned || defaultReportFileName(project);
  }
  let storedReportFileName = "";
  try {
    storedReportFileName = localStorage.getItem(REPORT_FILENAME_KEY) || "";
  } catch {}
  const fileNameInput = $("reportFileName");
  if (fileNameInput) {
    fileNameInput.value =
      storedReportFileName || defaultReportFileName(store.getState());
    fileNameInput.addEventListener("input", () => {
      try {
        localStorage.setItem(REPORT_FILENAME_KEY, fileNameInput.value);
      } catch {}
    });
  }
  let savedDocumentTitle = document.title;
  function preparePrintTitle() {
    const project = store.getState();
    savedDocumentTitle = document.title;
    const targetName = sanitizeReportFileName(fileNameInput?.value, project);
    if (fileNameInput && !fileNameInput.value.trim())
      fileNameInput.value = targetName;
    document.title = targetName;
    document.documentElement.style.setProperty(
      "--report-header-left",
      `"Note de calcul — ${(project.name || "Projet").replace(/"/g, "'")}"`,
    );
    document.documentElement.style.setProperty(
      "--report-header-right",
      `"Rév. ${project.revision}"`,
    );
  }
  function restorePrintTitle() {
    if (savedDocumentTitle) document.title = savedDocumentTitle;
  }
  window.addEventListener("beforeprint", preparePrintTitle);
  window.addEventListener("afterprint", restorePrintTitle);
  $("printReport").addEventListener("click", () => {
    refresh();
    preparePrintTitle();
    window.print();
    setTimeout(restorePrintTitle, 1500);
  });

  function renderMaterials() {
    const search = normalize($("materialSearch").value),
      family = $("materialFamily").value;
    const soils = catalog.soils.filter(
      (s) =>
        (!family || s.family === family) &&
        normalize(s.name + " " + s.family).includes(search),
    );
    $("materialCount").textContent =
      `${soils.length} sol${soils.length > 1 ? "s" : ""} sur ${catalog.soils.length}`;
    $("materialList").innerHTML = soils.length
      ? soils
          .map(
            (s) =>
              `<article class="glass-card material-card"><span class="eyebrow">${e(s.family)}</span><h2>${e(s.name)}</h2><p class="small">Classes RPS possibles : ${e(s.potentialRpsClasses.join(", ") || "à établir")}</p><dl><div><dt>Es indicatif</dt><dd>${range(s.parameters.Es)}</dd></div><div><dt>νs indicatif</dt><dd>${range(s.parameters.nu)}</dd></div></dl><div class="material-actions"><button class="btn-secondary" data-detail="${e(s.id)}">Voir la fiche</button><button class="btn-primary" data-select-material="${e(s.id)}">Utiliser ce sol</button></div></article>`,
          )
          .join("")
      : '<p class="notice">Aucun sol ne correspond à votre recherche.</p>';
  }
  function range(a) {
    return a.min === null
      ? a.typical === null
        ? "À renseigner"
        : e(f(a.typical) + " " + a.unit)
      : e(f(a.min) + " à " + f(a.max) + " " + a.unit);
  }
  function showMaterial(id) {
    const s = catalog.soils.find((s) => s.id === id);
    if (!s) return;
    const refs = [
      ...new Set(
        Object.values(s.parameters)
          .map((p) => p.source)
          .filter(Boolean),
      ),
    ];
    $("materialDetail").hidden = false;
    $("materialDetail").innerHTML =
      `<div class="detail-heading"><div><p class="eyebrow">${e(s.family)} · FICHE DU CATALOGUE</p><h2>${e(s.name)}</h2></div><button class="btn-secondary" id="closeMaterial">Fermer la fiche</button></div><p>${e(s.conditions.join(" "))}</p><p class="small">Classes RPS possibles : ${e(s.potentialRpsClasses.join(", "))}. Le choix de cette fiche ne modifie pas la classification du site.</p><div class="table-scroll"><table><thead><tr><th>Paramètre</th><th>Minimum</th><th>Typique</th><th>Maximum</th><th>Unité</th><th>Conditions / source</th></tr></thead><tbody>${Object.entries(
        s.parameters,
      )
        .map(
          ([k, p]) =>
            `<tr><th>${e(catalog.parameterDefinitions[k].label)}</th><td>${p.min === null ? "—" : f(p.min)}</td><td>${p.typical === null ? "Non établie" : f(p.typical)}</td><td>${p.max === null ? "—" : f(p.max)}</td><td>${e(p.unit)}</td><td>${e(p.conditions)} ${e(p.source || "Rapport requis")}</td></tr>`,
        )
        .join(
          "",
        )}</tbody></table></div><p class="notice">${e(s.warnings.join(" ") || "Valeurs indicatives à vérifier par une reconnaissance géotechnique.")} Les valeurs absentes restent à renseigner ; le milieu d’un intervalle proposé constitue seulement un scénario.</p><ul>${refs.map((id) => `<li><a href="${e(catalog.references[id].url)}" target="_blank" rel="noopener">${e(catalog.references[id].title)}</a></li>`).join("")}</ul><button class="btn-primary" data-select-material="${e(s.id)}">Utiliser ce sol pour le projet</button>`;
    $("closeMaterial").addEventListener("click", () => {
      $("materialDetail").hidden = true;
    });
    $("materialDetail").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  for (const family of [...new Set(catalog.soils.map((s) => s.family))]) {
    const option = document.createElement("option");
    option.value = family;
    option.textContent = family;
    $("materialFamily").append(option);
  }
  $("materialSearch").addEventListener("input", renderMaterials);
  $("materialFamily").addEventListener("change", renderMaterials);
  $("page-materials").addEventListener("click", (event) => {
    const detail = event.target.closest("[data-detail]");
    if (detail) showMaterial(detail.dataset.detail);
    const select = event.target.closest("[data-select-material]");
    if (select) {
      selectMaterial(select.dataset.selectMaterial);
      router.navigate("/soil");
    }
  });
  renderMaterials();
  // Dynamic inputs remain single instances across navigation.
  const groupFields = () =>
    document
      .querySelectorAll("#soilParameters .parameter-field:not(.used)")
      .forEach((el) => $("complementaryParameters").append(el));
  new MutationObserver(groupFields).observe($("soilParameters"), {
    childList: true,
  });
  groupFields();

  function refresh() {
    const ctx = getContext(),
      project = ctx.project,
      input = project.inputs;
    const soil = catalog.soils.find((s) => s.id === input.soilType);
    const total = $("resultants").querySelector("strong")?.textContent || "—";
    $("metric-load").textContent = total;
    $("metric-thickness").textContent = input.raft.rigid
      ? "Rigide"
      : f(Number(input.raft.thickness)) + " m";
    $("metric-behavior").textContent = input.raft.rigid
      ? "Limite théorique rigide"
      : Number(input.raft.thickness) === 0
        ? "Limite théorique souple"
        : "Comportement intermédiaire";
    $("metric-soil").textContent = soil?.name || "—";
    $("metric-site").textContent =
      "Classe " + input.siteClass + " · classification RPS";
    const invalid = $("btnCalculate").disabled;
    $("metric-state").textContent = ctx.computed
      ? "Calcul à jour"
      : invalid
        ? "À compléter"
        : "À recalculer";
    $("metric-state").closest(".status-metric").dataset.state = ctx.computed
      ? "ready"
      : invalid
        ? "invalid"
        : "dirty";
    $("metric-state-detail").textContent = ctx.computed
      ? "Résultats disponibles"
      : invalid
        ? "Vérifiez les données requises"
        : "Paramètres modifiés";
    $("resultsEmpty").hidden = ctx.computed;
    $("emptyCalculate").disabled = invalid;
    $("warning-count").textContent = $("warnings").children.length || "";
    const alerts = [...$("warnings").children].filter((el) =>
      /S5 :|Couche mince/.test(el.textContent),
    );
    $("critical-notice").replaceChildren(
      ...alerts.map((el) => el.cloneNode(true)),
    );
    $("critical-notice").hidden = !alerts.length;
    const compatible =
      soil?.potentialRpsClasses.includes(input.siteClass) ||
      input.soilType === "custom";
    $("soilCompatibility").hidden = compatible;
    $("soilCompatibility").textContent =
      "Cette fiche ne mentionne pas " +
      input.siteClass +
      " parmi ses classes possibles. La classe du site est conservée : vérifier les essais et la classification RPS.";
    if ($("projectName").value !== project.name)
      $("projectName").value = project.name;
    const persistence = store.getPersistence();
    $("saveStatus").textContent = persistence.message;
    $("saveStatus").dataset.saved = String(persistence.ok);
    $("projectRevision").textContent =
      "Révision " +
      project.revision +
      (project.updatedAt
        ? " · " + new Date(project.updatedAt).toLocaleTimeString("fr-FR")
        : "");
    if (!persistence.ok) {
      $("storageNotice").hidden = false;
      $("storageNotice").textContent = persistence.message;
    }
    $("overviewSummary").innerHTML =
      `<article class="glass-card page-card"><p class="eyebrow">TERRAIN</p><h2>${e(soil?.name || "Sol personnalisé")}</h2><p>${e(input.siteClass)} · Es ${e(input.soil.Es || "—")} MPa · νs ${e(input.soil.nu || "—")} · H ${e(input.soil.H || "—")} m</p><a href="/soil" data-route>Étudier le terrain →</a></article><article class="glass-card page-card"><p class="eyebrow">RADIER & CHARGES</p><h2>${e(input.geometry.B)} × ${e(input.geometry.L)} m</h2><p>${e($("metric-thickness").textContent)} · ${e(ctx.loadingLabel)}<br>Charge totale : ${e(total)}</p><a href="/loads" data-route>Configurer les charges →</a></article><article class="glass-card page-card"><p class="eyebrow">DERNIER CALCUL</p><h2>${ctx.computed ? f(ctx.response.s0) + " mm" : "En attente de calcul"}</h2><p>${ctx.computed ? "Tassement central du plan rigide. Aux points sélectionnés : " + f(Math.min(...ctx.points.map((p) => p.settlement))) + " à " + f(Math.max(...ctx.points.map((p) => p.settlement))) + " mm." : "Les résultats sont invalidés lorsque les entrées changent."}</p><a href="/results" data-route>Voir les résultats →</a></article>`;
    const stats = ctx.extremes;
    $("extremeMetrics").innerHTML = stats
      ? [
          ["Tassement minimal", f(stats.min.s) + " mm"],
          ["Tassement maximal", f(stats.max.s) + " mm"],
          ["Différentiel", f(stats.differential) + " mm"],
        ]
          .map(
            ([label, value]) =>
              `<article class="extreme-metric-box"><p class="eyebrow">${label}</p><h2>${value}</h2></article>`,
          )
          .join("")
      : '<p class="small">Résultats à recalculer pour les entrées actuelles.</p>';
    $("samplingNote").textContent = stats
      ? `Grille ${stats.resolution} × ${stats.resolution}, pas X ${f(stats.dx)} m / Y ${f(stats.dy)} m, complétée par les points de charge et centroïdes (${stats.count} évaluations). Extrema échantillonnés, pas une recherche exacte. β est le maximum des différentiels entre points voisins / distance entre points voisins.`
      : "";
    renderProgress(ctx);
    if (activePath === "/report")
      $("reportContent").innerHTML = renderReport(ctx);
    syncSidebar();
  }
  function renderProgress(ctx) {
    const steps = [
      ["/soil", "Terrain"],
      ["/geometry", "Radier"],
      ["/loads", "Charges"],
      ["/calculate", "Calcul"],
      ["/results", "Analyse"],
      ["/report", "Note"],
    ];
    const valid = (path) => !ctx.errors.some((err) => err.path === path);
    const state = (path) =>
      !valid(path)
        ? "À compléter"
        : path === "/soil"
          ? Object.values(ctx.project.inputs.origins).some(
              (o) => o.label === "Cas initial fourni",
            ) || ctx.project.inputs.siteClass === "S5"
            ? "À vérifier"
            : "Complétée"
          : path === "/geometry"
            ? !ctx.geometry
              ? "À compléter"
              : Math.max(ctx.geometry.B, ctx.geometry.L) /
                    Math.min(ctx.geometry.B, ctx.geometry.L) >
                  5
                ? "À vérifier"
                : "Complétée"
            : path === "/loads"
              ? !Object.values(ctx.loads).some((v) => v > 0)
                ? "À vérifier"
                : "Complétée"
              : ctx.computed
                ? "Complétée"
                : ctx.errors.length
                  ? "À compléter"
                  : "À vérifier";
    $("studyProgress").innerHTML = steps
      .map(
        ([path, label], i) =>
          `<a href="${path}" data-route class="study-step ${activePath === path ? "current" : ""}" ${activePath === path ? 'aria-current="step"' : ""}><span>${i + 1}</span><div><strong>${label}</strong><small>${state(path)}</small></div></a>`,
      )
      .join("");
    const index = steps.findIndex(([path]) => path === activePath);
    $("stepNavigation").innerHTML =
      index < 0
        ? '<a class="btn-secondary" href="/soil" data-route>Commencer / reprendre l’étude →</a>'
        : (index > 0
            ? `<a class="btn-secondary" href="${steps[index - 1][0]}" data-route>← Précédent · ${steps[index - 1][1]}</a>`
            : "<span></span>") +
          (index < steps.length - 1
            ? `<a class="btn-secondary" href="${steps[index + 1][0]}" data-route>Suivant · ${steps[index + 1][1]} →</a>`
            : '<a class="btn-secondary" href="/" data-route>Revenir au tableau de bord</a>');
    $("preflight").innerHTML = ctx.errors.length
      ? `<p class="notice">Le calcul est bloqué tant que ces entrées sont invalides. La navigation reste libre.</p><ul>${ctx.errors.map((err) => `<li>${e(err.message)} <a href="${err.path}" data-route>Corriger →</a></li>`).join("")}</ul>`
      : `<dl class="fixed-geometry"><div><dt>Radier</dt><dd>${f(ctx.geometry.B)} × ${f(ctx.geometry.L)} m</dd></div><div><dt>Maillage</dt><dd>${ctx.geometry.ids.length} cellules · ${ctx.geometry.interfaces.length} interfaces</dd></div><div><dt>Sol</dt><dd>Es ${e(ctx.project.inputs.soil.Es)} MPa</dd></div><div><dt>Charge nette</dt><dd>${f(Object.values(ctx.loads).reduce((a, b) => a + b, 0))} kN</dd></div></dl><p class="notice">Entrées numériques complètes. Leur validité physique et leur provenance restent à vérifier. ${e(ctx.loadingLabel)}</p>`;
  }
  store.subscribe(refresh);
  refresh();
  return { refresh, router };
}
