import test from "node:test";
import assert from "node:assert/strict";
import {
  createProjectStore,
  LocalProjectRepository,
  STORAGE_KEY,
  SCHEMA_VERSION,
  defaultProject,
  decodeProject,
  calculationIsCurrent,
} from "../src/project-store.js";
const memory = () => {
  const map = new Map();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
};
const open = (storage) =>
  createProjectStore(new LocalProjectRepository(storage));
test("projet versionné : sauvegarde, restauration et invalidation des entrées", () => {
  const storage = memory(),
    store = open(storage);
  store.markCalculated();
  assert.ok(calculationIsCurrent(store.getState()));
  const view = structuredClone(store.getState().view);
  view.zoomY = true;
  store.updateView(view);
  store.updateName("Étude A");
  let restored = open(storage);
  assert.ok(restored.restored);
  assert.ok(calculationIsCurrent(restored.getState()));
  assert.equal(restored.getState().name, "Étude A");
  assert.ok(restored.getState().view.zoomY);
  const input = structuredClone(restored.getState().inputs);
  input.soil.Es = "";
  restored.updateInputs(input);
  restored = open(storage);
  assert.equal(restored.getState().inputs.soil.Es, "");
  assert.equal(restored.getState().calculation, null);
  assert.equal(restored.getState().revision, 2);
  restored.reset();
  assert.deepEqual(restored.getState(), defaultProject());
});
test("des résultats provenant d’un autre moteur ou d’entrées modifiées sont rejetés", () => {
  const storage = memory(),
    store = open(storage);
  store.markCalculated();
  const project = structuredClone(store.getState());
  project.calculation.engineVersion = "old";
  assert.equal(decodeProject(JSON.stringify(project)).calculation, null);
  project.calculation = store.getState().calculation;
  project.inputs.soil.H = "9";
  assert.equal(decodeProject(JSON.stringify(project)).calculation, null);
});
test("sauvegarde corrompue : récupération archivée avant remplacement", () => {
  const storage = memory();
  storage.setItem(STORAGE_KEY, "{broken");
  const store = open(storage);
  assert.ok(store.notice);
  store.save();
  assert.equal(
    [...storage.map].find(([key]) => key.includes(".recovery."))[1],
    "{broken",
  );
  assert.equal(
    decodeProject(storage.getItem(STORAGE_KEY)).schemaVersion,
    SCHEMA_VERSION,
  );
});
test("schéma futur : aucune écriture automatique avant réinitialisation explicite", () => {
  const storage = memory(),
    raw = JSON.stringify({ ...defaultProject(), schemaVersion: 99 });
  storage.setItem(STORAGE_KEY, raw);
  const store = open(storage);
  store.save();
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(store.getPersistence().ok, false);
  store.reset();
  assert.equal(
    decodeProject(storage.getItem(STORAGE_KEY)).schemaVersion,
    SCHEMA_VERSION,
  );
  assert.ok(
    [...storage.map].some(([k, v]) => k.includes(".recovery.") && v === raw),
  );
});
test("stockage indisponible : édition en mémoire et signalement sans erreur fatale", () => {
  const store = open({
    getItem() {
      throw Error("denied");
    },
    setItem() {
      throw Error("quota");
    },
  });
  assert.ok(store.notice);
  store.updateName("En mémoire");
  assert.equal(store.getState().name, "En mémoire");
  assert.equal(store.getPersistence().ok, false);
});
test("validation du document local : structure, coordonnées et modes", () => {
  for (const change of [
    (p) => (p.view.customPoints[0].x = 16),
    (p) => (p.view.activePointIndex = 0.5),
    (p) => (p.inputs.siteClass = "S99"),
    (p) => (p.inputs.loading.mode = "bad"),
    (p) => (p.inputs.raft.geometryId = "new"),
  ]) {
    const p = defaultProject();
    change(p);
    assert.throws(() => decodeProject(JSON.stringify(p)));
  }
});

test("migration v1 : géométrie de référence, charges, matériaux, provenance et points conservés", async () => {
  const { readFileSync } = await import("node:fs");
  const old = JSON.parse(
    readFileSync(new URL("fixtures/phase-2-project.json", import.meta.url)),
  );
  const migrated = decodeProject(JSON.stringify(old));
  assert.equal(migrated.schemaVersion, SCHEMA_VERSION);
  assert.equal(migrated.inputs.geometry.B, 15);
  assert.equal(migrated.inputs.geometry.L, 20);
  assert.deepEqual(migrated.inputs.soil, old.inputs.soil);
  assert.deepEqual(migrated.inputs.loading.loads, old.inputs.loading.loads);
  assert.equal(migrated.inputs.reportReference, old.inputs.reportReference);
  assert.deepEqual(migrated.view.customPoints, old.view.customPoints);
  assert.equal(migrated.calculation, null);
  const storage = memory();
  storage.setItem(STORAGE_KEY, JSON.stringify(old));
  const store = open(storage);
  assert.ok(store.restored);
  store.save();
  assert.equal(
    decodeProject(storage.getItem(STORAGE_KEY)).inputs.soil.Es,
    "18",
  );
});
test("dimensions et axes incomplets conservés comme brouillon, sans résultats", () => {
  const project = defaultProject();
  project.inputs.geometry.B = "";
  project.inputs.geometry.x = ["", "2", "3"];
  project.calculation = null;
  const restored = decodeProject(JSON.stringify(project));
  assert.equal(restored.inputs.geometry.B, "");
  assert.equal(restored.inputs.geometry.x[0], "");
});
