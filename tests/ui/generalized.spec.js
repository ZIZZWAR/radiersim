import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const go = async (page, path) => {
  await page.locator(`.rail-link[href="${path}"]`).click();
  await expect(page.locator(".route-page:visible")).toHaveAttribute(
    "data-page",
    path,
  );
};
async function setup(page, B, L, nx, ny, N) {
  await page.goto("/geometry");
  await expect(page.locator("#geo-B")).toHaveValue("15");
  await page.locator("#geo-mode").selectOption("regular");
  await page.locator("#geo-B").fill(String(B));
  await page.locator("#geo-L").fill(String(L));
  await page.locator("#geo-nx").fill(String(nx));
  await page.locator("#geo-ny").fill(String(ny));
  await expect(page.locator("#concreteVolume")).toContainText(
    (B * L * 0.6).toLocaleString("fr-FR", { maximumFractionDigits: 3 }),
  );
  await go(page, "/loads");
  await page.locator("#loadEntry").selectOption("total");
  await page.locator("#totalLoad").fill(String(N));
}
for (const [B, L, nx, ny, N] of [
  [15, 20, 3, 3, 9000],
  [20, 30, 4, 5, 25000],
  [10, 15, 3, 4, 12000],
  [30, 40, 6, 8, 60000],
])
  test(`parcours complet ${B} × ${L}, ${nx} × ${ny}, ${N} kN`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await setup(page, B, L, nx, ny, N);
    await expect(page.locator('#loadTable input[id^="load-"]')).toHaveCount(
      nx * ny,
    );
    await go(page, "/calculate");
    await expect(page.locator("#launchCalculation")).toBeEnabled();
    await page.locator("#launchCalculation").click();
    await expect(page).toHaveURL(/\/results$/);
    await expect(page.locator("#shearTableBody tr")).toHaveCount(
      (nx - 1) * ny + (ny - 1) * nx,
    );
    await expect(page.locator("#extremeMetrics")).toContainText(
      "Tassement maximal",
    );
    await expect(page.locator("#samplingNote")).toContainText("21 × 21");
    await page.reload();
    await expect(page.locator("#calcStatusText")).toContainText(
      "Calcul à jour",
    );
    await go(page, "/report");
    await expect(page.locator("#reportContent")).toContainText(`${B} × ${L}`);
    await expect(page.locator("#reportContent")).toContainText(
      `${nx * ny} cellules`,
    );
    await expect(page.locator("#reportContent")).toContainText(
      "Extrêmes estimés",
    );
    await expect(page.locator("#reportContent")).toContainText("Charge totale");
    expect(errors).toEqual([]);
  });
test("progression libre, liens de correction, dimensions invalides restaurées puis corrigées", async ({
  page,
}) => {
  await page.goto("/soil");
  await expect(page.locator("#soil-Es")).toHaveValue("10");
  await page.locator("#soil-Es").fill("");
  await page.locator("#stepNavigation a").last().click();
  await expect(page).toHaveURL(/\/geometry$/);
  await page.locator("#geo-B").fill("");
  await page.reload();
  await expect(page.locator("#geo-B")).toHaveValue("");
  await go(page, "/calculate");
  await expect(page.locator("#launchCalculation")).toBeDisabled();
  await expect(page.locator("#preflight")).toContainText("Corriger");
  await page.locator('#preflight a[href="/geometry"]').first().click();
  await page.locator("#geo-B").fill("15");
  await go(page, "/soil");
  await page.locator("#soil-Es").fill("20");
  await go(page, "/calculate");
  await expect(page.locator("#launchCalculation")).toBeEnabled();
});
test("axes non uniformes, retraits et points avancés ; charges remises à zéro explicitement", async ({
  page,
}) => {
  await setup(page, 20, 30, 4, 5, 25000);
  await go(page, "/geometry");
  await page.locator("#geo-mode").selectOption("custom");
  await page.locator("#axisCoordsX").fill("1; 4; 11; 19");
  await page.locator("#axisCoordsY").fill("2; 5; 13; 20; 28");
  await page.locator("#axisGapsX").fill("3; 7; 8");
  await expect(page.locator("#axisCoordsX")).toHaveValue("1; 4; 11; 19");
  await expect(page.locator("#geo-marginX1")).toHaveValue("1");
  await page
    .locator("#pointCoordinates")
    .locator("xpath=..")
    .locator("summary")
    .click();
  await page.locator("#point-x-A1").fill("1.5");
  await expect(page.locator("#btnCalculate")).toBeEnabled();
  await go(page, "/loads");
  await expect(page.locator("#totalLoad")).toHaveValue("25000");
  await expect(page.locator('#loadTable input[id^="load-"]')).toHaveCount(20);
  await page.locator("#loadEntry").selectOption("individual");
  await page.locator("#loadMode").selectOption("custom");
  await page.locator("#load-A1").fill("12000");
  await go(page, "/geometry");
  await page.locator("#geo-B").fill("22");
  await expect(page.locator("#geometryNotice")).toContainText("remises à zéro");
  await go(page, "/loads");
  await expect(page.locator("#load-A1")).toHaveValue("0");
});
test("répartitions de N, coefficients normalisés, import et copie des forces", async ({
  page,
}) => {
  await setup(page, 20, 30, 4, 5, 25000);
  for (const mode of [
    "uniform",
    "symmetric",
    "asymmetric",
    "eccentric",
    "custom",
  ]) {
    await page.locator("#totalDistribution").selectOption(mode);
    await expect(page.locator("#btnCalculate")).toBeEnabled();
    const sum = await page
      .locator('#loadTable input[id^="load-"]')
      .evaluateAll((es) => es.reduce((a, e) => a + Number(e.value), 0));
    expect(sum).toBeCloseTo(25000, 7);
  }
  await page.locator("#weight-A1").fill("");
  await expect(page.locator("#btnCalculate")).toBeDisabled();
  expect(
    await page
      .locator("#raftSvg")
      .evaluate((svg) => svg.innerHTML.includes('="NaN"')),
  ).toBe(false);
  await page.locator("#weight-A1").fill("3");
  let sum = await page
    .locator('#loadTable input[id^="load-"]')
    .evaluateAll((es) => es.reduce((a, e) => a + Number(e.value), 0));
  expect(sum).toBeCloseTo(25000, 7);
  await page.reload();
  await expect(page.locator("#weight-A1")).toHaveValue("3");
  await page.locator("#copyLoads").click();
  const transfer = await page.locator("#loadTransfer").inputValue();
  expect(transfer.split("\n")).toHaveLength(20);
  await page.locator("#clearLoads").click();
  await page.locator("#loadTransfer").fill(transfer);
  await page.locator("#pasteLoads").click();
  await expect(page.locator("#loadEntry")).toHaveValue("individual");
  await expect(page.locator("#transferStatus")).toContainText("importées");
  await page.locator("#loadTransfer").fill("A1; -1");
  await page.locator("#pasteLoads").click();
  await expect(page.locator("#transferStatus")).toContainText(
    "chaque identifiant",
  );
});
test("migration réelle du projet phase 2 et recalcul avec les valeurs conservées", async ({
  page,
}) => {
  const old = JSON.parse(
    readFileSync(new URL("../fixtures/phase-2-project.json", import.meta.url)),
  );
  await page.addInitScript((project) => {
    if (!localStorage.getItem("radier-geotech.project"))
      localStorage.setItem("radier-geotech.project", JSON.stringify(project));
  }, old);
  await page.goto("/soil");
  await expect(page.locator("#soil-Es")).toHaveValue("18");
  await expect(page.locator("#reportReference")).toHaveValue(
    "Rapport conservé",
  );
  await expect(page.locator("#resultsPanel")).toBeHidden();
  await go(page, "/loads");
  await expect(page.locator("#load-A1")).toHaveValue("1300");
  await page.locator("#btnCalculate").click();
  await go(page, "/results");
  await expect(page.locator("#inputX2")).toHaveValue("5");
  await expect(page.locator("#inputY2")).toHaveValue("7");
  await page.reload();
  await expect(page.locator("#calcStatusText")).toContainText("Calcul à jour");
});
test("B > L, graphiques dynamiques, résolution, export et impression", async ({
  page,
}) => {
  await setup(page, 40, 20, 6, 4, 50000);
  await page.locator("#totalDistribution").selectOption("eccentric");
  await page.locator("#btnCalculate").click();
  await go(page, "/results");
  await page.locator("#inputX3").fill("40");
  await page.locator("#inputY3").fill("20");
  await page.locator("#sampleResolution").selectOption("41");
  await expect(page.locator("#samplingNote")).toContainText("41 × 41");
  await page.locator('[data-gmode="convergence"]').click();
  await expect(page.locator("#curveSvg path")).toHaveCount(4);
  await page.locator('[data-gmode="shear"]').click();
  await expect(page.locator("#curveSvg")).toContainText("Effort Tranchant");
  const download = page.waitForEvent("download");
  await page.locator("#btnExportPng").click();
  expect(await (await download).failure()).toBeNull();
  await go(page, "/report");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#studyProgress")).toBeHidden();
  await expect(page.locator("#reportContent")).toContainText("40 × 20");
  await expect(page.locator("#reportContent")).toBeVisible();
});

test("maillage 1 × 1 : axe centré, retraits explicites et aucune interface", async ({
  page,
}) => {
  await setup(page, 10, 20, 1, 1, 10000);
  await go(page, "/geometry");
  await expect(page.locator("#geo-marginX0")).toHaveValue("5");
  await expect(page.locator("#geo-marginX0")).toBeDisabled();
  await expect(page.locator("#geo-marginY0")).toHaveValue("10");
  await page.locator("#btnCalculate").click();
  await go(page, "/results");
  await expect(page.locator("#shearTableBody tr")).toHaveCount(0);
  await expect(page.locator("#shearSummaryBadge")).toContainText(
    "Aucune interface",
  );
  await expect(page.locator("#extremeMetrics")).toContainText(
    "Tassement maximal",
  );
  await page.locator('[data-gmode="convergence"]').click();
  await expect(page.locator("#curveSvg path")).toHaveCount(4);
});
