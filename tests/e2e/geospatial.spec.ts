import { test, expect } from "@playwright/test";
test("terrain profile draws routes and blocks unavailable real terrain", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/lab/terrain-profile");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(
    page.getByRole("heading", { name: "Terrain profile", exact: true }),
  ).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "Terrain profile", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tahoe route", exact: true }).click();
  await page
    .getByRole("button", { name: "Calculate profile", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Real terrain is required",
  );
  await expect(
    page.getByRole("button", { name: "Export CSV", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Draw route", exact: true }).click();
  await page
    .locator(".geo-map-host canvas")
    .click({ position: { x: 250, y: 240 } });
  await page
    .locator(".geo-map-host canvas")
    .click({ position: { x: 300, y: 240 } });
  await page
    .getByRole("button", { name: "Finish drawing", exact: true })
    .click();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByRole("alert")).toBeEmpty();
  await page.screenshot({
    path: info.outputPath("terrain-profile.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "地形剖面", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "淹没分析", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});

declare const process: { env: Record<string, string | undefined> };
test("online terrain profile chart and map linkage", async ({ page }, info) => {
  test.skip(
    process.env.ATLAS_ONLINE !== "1",
    "Requires the configured local development terrain service",
  );
  await page.goto("http://localhost:5173/lab/terrain-profile");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(page.getByRole("status")).toHaveText("Real terrain ready", {
    timeout: 50000,
  });
  await page.getByRole("button", { name: "Tahoe route", exact: true }).click();
  await page
    .getByRole("button", { name: "Calculate profile", exact: true })
    .click();
  await expect(page.locator(".geo-stats")).toBeVisible({ timeout: 50000 });
  await expect(page.locator(".geo-chart polyline")).toHaveCount(1);
  await page.getByLabel("Locate sample", { exact: true }).fill("64");
  await expect(page.locator(".geo-chart p")).toContainText("1810");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("terrain-profile.csv");
  await page.screenshot({
    path: info.outputPath("terrain-profile-real.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.locator(".geo-chart polyline")).toHaveCount(0);
});

test("terrain excavation blocks ellipsoid data and restores its boundary", async ({
  page,
}) => {
  await page.goto("/lab/terrain-excavation");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(
    page.getByRole("heading", { name: "Terrain excavation", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mountain footprint", exact: true })
    .click();
  await page.getByRole("button", { name: "Excavate", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Real terrain is required",
  );
  await page
    .getByRole("button", { name: "Restore terrain", exact: true })
    .click();
  await expect(page.getByRole("alert")).toBeEmpty();
  await expect(page.locator("canvas")).toHaveCount(1);
});
test("online terrain excavation depth toggle and restoration", async ({
  page,
}, info) => {
  test.skip(
    process.env.ATLAS_ONLINE !== "1",
    "Requires local development terrain",
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173/lab/terrain-excavation");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(page.getByRole("status")).toHaveText("Real terrain ready", {
    timeout: 50000,
  });
  await page
    .getByRole("button", { name: "Mountain footprint", exact: true })
    .click();
  await page.getByRole("button", { name: "Excavate", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Excavation ready", {
    timeout: 50000,
  });
  await expect(page.locator(".geo-stats")).toContainText("Excavated");
  const before = await page.locator(".geo-stats").innerText();
  await page.getByLabel("Excavation depth", { exact: true }).fill("80");
  await expect(page.locator(".geo-stats")).not.toHaveText(before, {
    useInnerText: true,
  });
  await page.getByLabel("Show excavation", { exact: true }).uncheck();
  await page.getByLabel("Show excavation", { exact: true }).check();
  await page.screenshot({
    path: info.outputPath("terrain-excavation-real.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Restore terrain", exact: true })
    .click();
  await expect(page.locator(".geo-stats")).toContainText("Draw boundary");
  await page
    .getByRole("link", { name: "Terrain profile", exact: true })
    .click();
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("model section clips axes, reverses, boxes and restores without terrain", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/lab/model-section");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(page.getByRole("status")).toHaveText("Example building ready", {
    timeout: 30000,
  });
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.screenshot({
    path: info.outputPath("model-section-x.png"),
    fullPage: true,
  });
  const bounds = await page.locator("canvas").boundingBox();
  expect(bounds).not.toBeNull();
  if (bounds) {
    await page.mouse.move(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      bounds.x + bounds.width / 2 + 60,
      bounds.y + bounds.height / 2,
      { steps: 8 },
    );
    await page.mouse.up();
    await page.getByRole("button", { name: "Reset view", exact: true }).click();
  }
  await page.getByLabel("Section position", { exact: true }).fill("6");
  await expect(page.locator(".geo-stats")).toContainText("6 m");
  await page.getByLabel("Reverse retained side", { exact: true }).check();
  await page.getByLabel("Section axis", { exact: true }).selectOption("z");
  await page.getByLabel("Section position", { exact: true }).fill("12.5");
  await page.screenshot({
    path: info.outputPath("model-section-z.png"),
    fullPage: true,
  });
  await page.getByLabel("Section axis", { exact: true }).selectOption("y");
  await expect(page.locator(".geo-stats")).toContainText("Y section");
  await page.getByLabel("Section mode", { exact: true }).selectOption("box");
  await page.getByLabel("Section box size", { exact: true }).fill("60");
  await page.getByLabel("Show section guide", { exact: true }).check();
  await expect(page.locator(".geo-stats")).toContainText("60%");
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: info.outputPath("model-section-box.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Restore model", exact: true })
    .click();
  await expect(
    page.getByLabel("Enable clipping", { exact: true }),
  ).not.toBeChecked();
  await expect(page.locator(".geo-stats")).toContainText("Full model");
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "模型剖切", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "地形开挖", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});
