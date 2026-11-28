import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const before = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  }),
  after = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await Promise.all([
  before.goto("http://127.0.0.1:3100"),
  after.goto("http://127.0.0.1:3000"),
]);
for (const page of [before, after])
  await page
    .locator("#calcStatusText")
    .filter({ hasText: "Calcul à jour" })
    .waitFor();
const snapshot = (page) =>
  page.evaluate(() => ({
    paths: [...document.querySelectorAll("#curveSvg path")].map((e) =>
      e.getAttribute("d"),
    ),
    labels: document.querySelector("#curveSvg").textContent,
    resultants: document.querySelector("#resultants").textContent,
    calculation: document.querySelector("#calculationSummary").textContent,
    shear: document.querySelector("#shearTableBody").textContent,
  }));
const scenarios = [];
async function compare(name) {
  assert.deepEqual(await snapshot(after), await snapshot(before));
  scenarios.push({ name, equal: true });
}
await compare("Cas initial");
for (const mode of ["preset-B", "preset-C", "uniform", "custom"]) {
  await after.locator("#tab-2").click();
  for (const page of [before, after]) {
    if (await page.locator("#tab-2").count())
      await page.locator("#tab-2").click();
    await page.locator("#loadMode").selectOption(mode);
    if (mode === "uniform") await page.locator("#uniformPressure").fill("45");
    if (mode === "custom") await page.locator("#load-A1").fill("1500");
    await page.locator("#btnCalculate").click();
  }
  await compare(mode);
}
await after.locator("#tab-1").click();
for (const page of [before, after]) {
  if (await page.locator("#tab-1").count())
    await page.locator("#tab-1").click();
  await page.locator("#soil-Es").fill("25");
  await page.locator("#soil-nu").fill("0.25");
  await page.locator("#soil-H").fill("10");
}
await after.locator("#tab-3").click();
for (const d of ["0", "0.8", "999"]) {
  for (const page of [before, after]) {
    if (await page.locator("#tab-3").count())
      await page.locator("#tab-3").click();
    await page
      .locator(
        '#thicknessGroup [data-thick="' +
          (page === before && d === "0.8" ? "0.8" : d) +
          '"]',
      )
      .click();
    await page.locator("#btnCalculate").click();
  }
  await compare("Sol modifié, épaisseur " + d);
}
const viewports = [];
for (const width of [360, 390, 768, 1024, 1366, 1440, 1920]) {
  await after.setViewportSize({
    width,
    height: width === 1366 ? 768 : width === 1920 ? 1080 : 1000,
  });
  for (let tab = 0; tab < 4; tab++) {
    await after.locator("#tab-" + tab).click();
    const measured = await after.evaluate(() => ({
      width: innerWidth,
      content: document.documentElement.scrollWidth,
    }));
    assert.ok(measured.content <= width, JSON.stringify({ tab, ...measured }));
  }
  viewports.push({ width, panels: 4, horizontalOverflow: false });
}
writeFileSync(
  "docs/visual-v2-validation.json",
  JSON.stringify({ baseline: "7972610", scenarios, viewports }, null, 2),
);
console.log(
  JSON.stringify({
    scenarios: scenarios.length,
    viewports: viewports.length,
    result: "identical numeric outputs and SVG paths; no horizontal overflow",
  }),
);
await browser.close();
