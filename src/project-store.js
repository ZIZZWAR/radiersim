import { PRESETS } from "./loading.js";
import { DEMO_SPEC, buildGeometry } from "./geometry.js";

export const SCHEMA_VERSION = 2;
export const ENGINE_VERSION = "elastic-geometry-v2";
("elastic-v1-6c7072db6748dbb1aee5659b36c85bd0e59668b2");
export const STORAGE_KEY = "radier-geotech.project";
const copy = (value) => JSON.parse(JSON.stringify(value));
export function defaultProject() {
  return {
    schemaVersion: SCHEMA_VERSION,
    name: "Étude du radier",
    revision: 0,
    updatedAt: "",
    inputs: {
      siteClass: "S3",
      soilType: "custom",
      soil: {
        Es: "10",
        nu: "0.35",
        H: "20",
        gamma: "",
        c: "",
        phi: "",
        Su: "",
        Vs: "",
        N60: "",
        IP: "",
        w: "",
      },
      concrete: { Eb: "32164", nub: "0.2", alpha: "1.5" },
      raft: {
        geometryId: "rectangle-cartesian",
        thickness: "0.6",
        rigid: false,
      },
      geometry: {
        B: 15,
        L: 20,
        nx: 3,
        ny: 3,
        mode: "regular",
        marginX0: 2.5,
        marginX1: 2.5,
        marginY0: 20 / 6,
        marginY1: 20 / 6,
        x: [2.5, 7.5, 12.5],
        y: [20 / 6, 10, 100 / 6],
        points: {},
      },
      loading: {
        entry: "individual",
        total: "9000",
        distribution: "uniform",
        coefficients: {},
        eccentricity: "1",
        selfWeightNote: "",
        mode: "preset-A",
        uniformPressure: "30",
        axes: { A: "1000", B: "1000", C: "1000" },
        loads: Object.fromEntries(
          Object.entries(PRESETS["Modèle A"].loads).map(([k, v]) => [
            k,
            String(v),
          ]),
        ),
      },
      reportReference: "",
      origins: {},
    },
    view: {
      modelKey: "Actuel",
      thickness: 0.6,
      placedCount: 3,
      activePointIndex: 0,
      manualTargetSelected: false,
      customPoints: [
        { x: 0, y: 10, name: "Point 1" },
        { x: 7.5, y: 10, name: "Point 2" },
        { x: 15, y: 10, name: "Point 3" },
      ],
      showComparison: true,
      graphMode: "settlement",
      showShearEdges: true,
      zoomY: false,
      resolution: 21,
    },
    calculation: null,
    ui: { sidebarCollapsed: false },
  };
}
export function inputSignature(inputs) {
  return JSON.stringify(inputs);
}
export function calculationIsCurrent(project) {
  return (
    project.calculation?.engineVersion === ENGINE_VERSION &&
    project.calculation.signature === inputSignature(project.inputs)
  );
}
/** v1 was the fixed 15 × 20 study. Preserve inputs, observations and provenance, invalidate old outputs. */
export function migrateProject(value) {
  if (value?.schemaVersion !== 1) return value;
  const next = copy(value);
  next.schemaVersion = SCHEMA_VERSION;
  next.inputs.geometry = structuredClone(DEMO_SPEC);
  next.inputs.raft.geometryId = "rectangle-cartesian";
  Object.assign(next.inputs.loading, {
    entry: "individual",
    total: String(
      Object.values(next.inputs.loading.loads).reduce(
        (a, b) => a + Number(b),
        0,
      ),
    ),
    distribution: "uniform",
    coefficients: {},
    eccentricity: "1",
    selfWeightNote: "",
  });
  next.view.resolution = 21;
  next.calculation = null;
  return next;
}
export function decodeProject(raw) {
  const value = migrateProject(JSON.parse(raw));
  if (value?.schemaVersion !== SCHEMA_VERSION)
    throw Error(
      "Version de sauvegarde non prise en charge. Vos données sont conservées ; réinitialisez uniquement si vous souhaitez les remplacer.",
    );
  const i = value.inputs,
    v = value.view,
    g = i?.geometry;
  let bounds;
  try {
    bounds = buildGeometry(g);
  } catch {}
  const texts = (obj) =>
    obj &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.values(obj).every((x) => typeof x === "string" && x.length <= 4000);
  if (
    !i ||
    !v ||
    !g ||
    !texts(i.soil) ||
    !texts(i.concrete) ||
    !i.raft ||
    !i.loading ||
    !texts(i.loading.loads) ||
    !texts(i.loading.axes) ||
    !texts(i.loading.coefficients) ||
    !i.origins ||
    typeof i.origins !== "object" ||
    !Number.isInteger(value.revision) ||
    value.revision < 0 ||
    typeof value.name !== "string" ||
    !value.ui ||
    typeof value.ui.sidebarCollapsed !== "boolean" ||
    !["S1", "S2", "S3", "S4", "S5"].includes(i.siteClass) ||
    !["individual", "total"].includes(i.loading.entry) ||
    ![
      "preset-A",
      "preset-B",
      "preset-C",
      "uniform",
      "symmetric",
      "asymmetric",
      "eccentric",
      "custom",
    ].includes(i.loading.mode) ||
    !["uniform", "symmetric", "asymmetric", "eccentric", "custom"].includes(
      i.loading.distribution,
    ) ||
    i.raft.geometryId !== "rectangle-cartesian" ||
    !["settlement", "shear", "convergence"].includes(v.graphMode) ||
    ![11, 21, 41].includes(v.resolution) ||
    !Array.isArray(g.x) ||
    !Array.isArray(g.y) ||
    g.x.length > 16 ||
    g.y.length > 16 ||
    !g.points ||
    !["regular", "custom"].includes(g.mode) ||
    !Number.isInteger(v.placedCount) ||
    v.placedCount < 0 ||
    v.placedCount > 3 ||
    !Number.isInteger(v.activePointIndex) ||
    v.activePointIndex < 0 ||
    v.activePointIndex > 2 ||
    !Array.isArray(v.customPoints) ||
    v.customPoints.length !== 3 ||
    v.customPoints.some(
      (p) =>
        p !== null &&
        (!Number.isFinite(p.x) ||
          !Number.isFinite(p.y) ||
          p.x < 0 ||
          p.y < 0 ||
          p.x > (bounds?.B ?? 1000) ||
          p.y > (bounds?.L ?? 1000)),
    )
  )
    throw Error(
      "Sauvegarde locale illisible. Un projet de démonstration est affiché ; la sauvegarde originale sera archivée avant remplacement.",
    );
  for (const k of Object.keys(defaultProject().inputs.soil))
    if (typeof i.soil[k] !== "string")
      throw Error("Paramètres du sol incomplets.");
  value.inputs.origins = Object.fromEntries(
    Object.keys(i.soil).flatMap((k) => {
      const o = i.origins[k];
      return o && typeof o.label === "string" && typeof o.details === "string"
        ? [
            [
              k,
              {
                label: o.label.slice(0, 200),
                details: o.details.slice(0, 4000),
              },
            ],
          ]
        : [];
    }),
  );
  if (
    !calculationIsCurrent(value) ||
    !Number.isFinite(Date.parse(value.calculation?.calculatedAt))
  )
    value.calculation = null;
  return value;
}
export class LocalProjectRepository {
  constructor(storage) {
    this.storage = storage;
    this.recovery = null;
    this.blocked = false;
  }
  read() {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return { project: null, notice: "" };
      try {
        const project = decodeProject(raw);
        if (JSON.parse(raw).schemaVersion === 1) this.recovery = raw;
        return { project, notice: "" };
      } catch (error) {
        this.recovery = raw;
        try {
          this.blocked = JSON.parse(raw)?.schemaVersion !== SCHEMA_VERSION;
        } catch {}
        return { project: null, notice: error.message };
      }
    } catch {
      return {
        project: null,
        notice:
          "Le stockage local est indisponible. Le projet reste utilisable en mémoire mais ne sera pas conservé après fermeture.",
      };
    }
  }
  write(project) {
    if (this.blocked)
      return {
        ok: false,
        message:
          "Sauvegarde suspendue : une version de projet plus récente est déjà présente.",
      };
    try {
      if (this.recovery) {
        this.storage.setItem(
          STORAGE_KEY + ".recovery." + Date.now(),
          this.recovery,
        );
        this.recovery = null;
      }
      this.storage.setItem(STORAGE_KEY, JSON.stringify(project));
      return { ok: true, message: "Sauvegardé localement" };
    } catch {
      return {
        ok: false,
        message:
          "Sauvegarde locale impossible. Les modifications restent uniquement en mémoire.",
      };
    }
  }
  reset() {
    this.blocked = false;
    return this.write(defaultProject());
  }
}
export function createProjectStore(repository) {
  const loaded = repository.read();
  let state = loaded.project || defaultProject();
  let persistence = {
    ok: !loaded.notice,
    message: loaded.notice || "Projet local prêt",
  };
  const listeners = new Set();
  function emit() {
    for (const fn of listeners) fn(state, persistence);
  }
  function save() {
    persistence = repository.write(state);
    emit();
  }
  function changed() {
    state.revision++;
    state.updatedAt = new Date().toISOString();
    save();
  }
  return {
    restored: !!loaded.project,
    notice: loaded.notice,
    getState: () => state,
    getPersistence: () => persistence,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    updateInputs(inputs) {
      if (inputSignature(inputs) === inputSignature(state.inputs)) return false;
      state.inputs = copy(inputs);
      state.calculation = null;
      changed();
      return true;
    },
    updateView(view) {
      const v = copy(view);
      if (JSON.stringify(v) === JSON.stringify(state.view)) return;
      state.view = v;
      save();
    },
    updateName(name) {
      if (name === state.name) return;
      state.name = String(name).slice(0, 120);
      changed();
    },
    updateUI(ui) {
      state.ui = { ...state.ui, ...ui };
      save();
    },
    markCalculated(results = null) {
      state.calculation = {
        engineVersion: ENGINE_VERSION,
        signature: inputSignature(state.inputs),
        calculatedAt: new Date().toISOString(),
        results,
      };
      save();
    },
    reset() {
      state = defaultProject();
      repository.reset();
      save();
    },
    save,
  };
}
