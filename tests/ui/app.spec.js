import { test, expect } from "@playwright/test";
const go = async (page, path) => {
  await page.locator(`.navigation-rail a[href="${path}"]`).click();
  await expect(page.locator(".route-page:visible")).toHaveAttribute(
    "data-page",
    path,
  );
};
const ready = async (page) => {
  await page.goto("/");
  await expect(page.locator("#metric-state")).toHaveText("Calcul à jour");
};

test("calcul paramétrique, graphiques, plein écran et PNG conservés", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ready(page);
  await go(page, "/results");
  await expect(page.locator("#cellsGroup rect")).toHaveCount(9);
  const before = await page.locator("#curveSvg").textContent();
  await go(page, "/soil");
  await page.locator("#soil-Es").fill("20");
  await expect(page.locator("#resultsPanel")).toBeHidden();
  await page.locator("#btnCalculate").click();
  await go(page, "/results");
  expect(await page.locator("#curveSvg").textContent()).not.toBe(before);
  await page.locator('[data-gmode="shear"]').click();
  await expect(page.locator("#curveSvg")).toContainText("Effort Tranchant");
  await expect(page.locator("#shearTableBody tr")).toHaveCount(12);
  await page.locator('[data-gmode="convergence"]').click();
  await expect(page.locator("#curveSvg path")).toHaveCount(4);
  await page.locator('[data-gmode="settlement"]').click();
  for (const id of ["btnFullCurve", "btnFullRaft"]) {
    await page.locator("#" + id).click();
    await expect(page.locator(".card-fullscreen")).toHaveCount(1);
    await expect
      .poll(async () =>
        Math.round((await page.locator(".card-fullscreen").boundingBox()).x),
      )
      .toBe(22);
    const full = await page.locator(".card-fullscreen").boundingBox();
    expect(Math.round(full.width)).toBe(page.viewportSize().width - 44);
    await page.keyboard.press("Escape");
    await expect(page.locator(".card-fullscreen")).toHaveCount(0);
  }
  const download = page.waitForEvent("download");
  await page.locator("#btnExportPng").click();
  const dl = await download;
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
  expect(await dl.failure()).toBeNull();
  expect(errors).toEqual([]);
});

test("cinq classes, quatorze sols, huit modes et contraintes liées", async ({
  page,
}) => {
  await ready(page);
  await go(page, "/soil");
  for (const site of ["S1", "S2", "S3", "S4", "S5"]) {
    await page.locator("#siteClass").selectOption(site);
    await expect(
      page.locator(`#rpsSiteTable tr[data-rps-row="${site}"]`),
    ).toHaveClass(/active/);
    if (site === "S5")
      await expect(page.locator("#warnings")).toContainText("spécifique");
  }
  const ids = await page
    .locator("#soilType option")
    .evaluateAll((os) => os.map((o) => o.value));
  expect(ids.length).toBeGreaterThan(5);
  expect(ids).toContain("custom");
  for (const id of ids.slice(0, 10)) {
    await page.locator("#soilType").selectOption(id);
    await expect(page.locator("#config-1 input[type=number]")).toHaveCount(11);
    await expect(page.locator("#soilConditions")).not.toBeEmpty();
  }
  await page.locator("#referenceCase").click();
  await go(page, "/loads");
  for (const mode of [
    "preset-A",
    "preset-B",
    "preset-C",
    "uniform",
    "symmetric",
    "asymmetric",
    "eccentric",
    "custom",
  ]) {
    await page.locator("#loadMode").selectOption(mode);
    await page.locator("#btnCalculate").click();
    await expect(page.locator("#calcStatusText")).toContainText(
      "Calcul à jour",
    );
    await expect(page.locator("#calculationSummary")).toContainText("Kz =");
    await expect(page.locator("#errors")).toBeEmpty();
  }
  await page.locator("#loadMode").selectOption("symmetric");
  await page.locator("#load-A1").fill("123");
  for (const id of ["A1", "C1", "A3", "C3"])
    await expect(page.locator("#load-" + id)).toHaveValue("123");
  await page.locator("#loadMode").selectOption("uniform");
  await page.locator("#uniformPressure").fill("50");
  await expect(page.locator("#resultants")).toContainText("15");
  await page.locator("#loadMode").selectOption("asymmetric");
  await page.locator("#axis-A").fill("1500");
  for (const r of "123")
    await expect(page.locator("#load-A" + r)).toHaveValue("1500");
});

test("validation, limites souple/rigide, charge nulle et points interactifs", async ({
  page,
}) => {
  await ready(page);
  for (const [id, value, path] of [
    ["soil-Es", "0", "/soil"],
    ["soil-nu", "0.5", "/soil"],
    ["soil-H", "-1", "/soil"],
    ["alpha", "0", "/geometry"],
  ]) {
    await go(page, path);
    const prev = await page.locator("#" + id).inputValue();
    await page.locator("#" + id).fill(value);
    await expect(page.locator("#btnCalculate")).toBeDisabled();
    await expect(page.locator("#errors")).not.toBeEmpty();
    await page.locator("#" + id).fill(prev);
  }
  await go(page, "/geometry");
  for (const d of ["0", "999"]) {
    await page.locator(`[data-thick="${d}"]`).click();
    await page.locator("#btnCalculate").click();
    await expect(page.locator("#shearTableBody")).toContainText(
      "Non applicable",
    );
  }
  await page.locator('[data-thick="0.6"]').click();
  await go(page, "/loads");
  await page.locator("#loadMode").selectOption("uniform");
  await page.locator("#uniformPressure").fill("0");
  await page.locator("#btnCalculate").click();
  await expect(page.locator("#resultants")).toContainText("Indéterminée");
  await go(page, "/results");
  await page.locator("#inputX2").fill("5");
  await page.locator("#inputY2").fill("7");
  await expect(page.locator("#customPinsGroup circle")).toHaveCount(4);
  await page.locator("#raftSvg").click({ position: { x: 100, y: 140 } });
  await expect(page.locator("#errors")).toBeEmpty();
});

test("huit URL directes, actualisation, menu actif et historique", async ({
  page,
}) => {
  const errors = [],
    failed = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) failed.push(r.url());
  });
  for (const path of [
    "/",
    "/soil",
    "/geometry",
    "/loads",
    "/results",
    "/calculate",
    "/materials",
    "/report",
  ]) {
    const response = await page.goto(path);
    expect(response.status()).toBe(200);
    await expect(page.locator(".route-page:visible")).toHaveAttribute(
      "data-page",
      path,
    );
    await expect(
      page.locator('.rail-link[aria-current="page"]'),
    ).toHaveAttribute("href", path);
    await page.reload();
    await expect(page.locator(".route-page:visible")).toHaveAttribute(
      "data-page",
      path,
    );
  }
  await go(page, "/soil");
  await go(page, "/loads");
  await page.goBack();
  await expect(page).toHaveURL(/\/soil$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/loads$/);
  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});

test("état partagé : saisies, provenance, résultats invalidés et restauration", async ({
  page,
}) => {
  await ready(page);
  await page.locator("#projectName").fill("Projet Phase 2");
  await go(page, "/soil");
  await page.locator("#soil-Es").fill("24");
  await page.locator("#reportReference").fill("Rapport GEO 42");
  await go(page, "/geometry");
  await page.locator("#thickness").fill("0.75");
  await go(page, "/loads");
  await page.locator("#loadMode").selectOption("custom");
  await page.locator("#load-A1").fill("1234");
  await page.reload();
  await expect(page.locator("#load-A1")).toHaveValue("1234");
  await expect(page.locator("#resultsPanel")).toBeHidden();
  await go(page, "/soil");
  await expect(page.locator("#soil-Es")).toHaveValue("24");
  await expect(page.locator("#source-Es")).toContainText("Saisie manuelle");
  await expect(page.locator("#reportReference")).toHaveValue("Rapport GEO 42");
  await go(page, "/geometry");
  await expect(page.locator("#thickness")).toHaveValue("0.75");
  await go(page, "/report");
  await expect(page.locator("#reportContent")).toContainText(
    "Aucun résultat actuel",
  );
  await expect(page.locator("#reportContent")).toContainText("Projet Phase 2");
  await page.locator("#btnCalculate").click();
  await expect(page.locator("#reportContent")).toContainText("Kz");
  await go(page, "/results");
  await page.locator("#inputX2").fill("5");
  await page.locator("#inputY2").fill("7");
  await page
    .locator("label")
    .filter({ has: page.locator("#showComparison") })
    .click();
  await page.locator('[data-gmode="shear"]').click();
  const curve = await page.locator("#curveSvg").textContent();
  await page.reload();
  await expect(page.locator("#calcStatusText")).toContainText("Calcul à jour");
  await expect(page.locator("#inputX2")).toHaveValue("5");
  await expect(page.locator("#inputY2")).toHaveValue("7");
  await expect(page.locator("#showComparison")).not.toBeChecked();
  expect(await page.locator("#curveSvg").textContent()).toBe(curve);
  await go(page, "/soil");
  await page.locator("#soil-Es").fill("");
  await page.reload();
  await expect(page.locator("#soil-Es")).toHaveValue("");
  await expect(page.locator("#btnCalculate")).toBeDisabled();
  await go(page, "/report");
  await expect(page.locator("#reportContent")).toContainText(
    "Aucun résultat actuel",
  );
  await page.locator("#btnReset").click();
  await expect(page.locator("#soil-Es")).toHaveValue("10");
  await go(page, "/");
  await expect(page.locator("#projectName")).toHaveValue("Étude du radier");
});

test("bibliothèque : recherche, famille, fiche et sélection sans reclasser le site", async ({
  page,
}) => {
  await ready(page);
  await go(page, "/materials");
  await expect(page.locator(".material-card")).toHaveCount(114);
  await page.locator("#materialSearch").fill("rocher");
  expect(await page.locator(".material-card").count()).toBeGreaterThanOrEqual(2);
  await page.locator('[data-detail="rock"]').click();
  await expect(page.locator("#materialDetail")).toContainText("Minimum");
  await expect(page.locator("#materialDetail")).toContainText("Rapport requis");
  await page.locator("#materialSearch").fill("");
  const family = await page
    .locator("#materialFamily option")
    .nth(1)
    .getAttribute("value");
  await page.locator("#materialFamily").selectOption(family);
  expect(await page.locator(".material-card").count()).toBeLessThan(114);
  await page.locator("#materialFamily").selectOption("");
  await page.locator('.material-card [data-select-material="rock"]').click();
  await expect(page).toHaveURL(/\/soil$/);
  await expect(page.locator("#soilType")).toHaveValue("rock");
  await expect(page.locator("#siteClass")).toHaveValue("S3");
  await expect(page.locator("#soilCompatibility")).toBeVisible();
  await expect(page.locator("#btnCalculate")).toBeDisabled();
});

test("menu rétractable, mobile sans débordement et impression dédiée", async ({
  page,
}) => {
  await ready(page);
  await page.locator("#toggleSidebar").click();
  await expect(page.locator("body")).toHaveClass(/sidebar-collapsed/);
  await go(page, "/results");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#toggleSidebar").click();
  await expect(page.locator("#toggleSidebar")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await go(page, "/soil");
  await expect(page.locator("#toggleSidebar")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  for (const path of [
    "/",
    "/geometry",
    "/loads",
    "/results",
    "/calculate",
    "/materials",
    "/report",
  ]) {
    await page.locator("#toggleSidebar").click();
    await go(page, path);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#reportContent")).toBeVisible();
  await expect(page.locator(".app-header")).toBeHidden();
  await expect(page.locator(".navigation-rail")).toBeHidden();
  await expect(page.locator(".common-notes")).toBeHidden();
});
