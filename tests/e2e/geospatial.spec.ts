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
  test.skip(process.env.ATLAS_ONLINE !== "1", "Requires the configured local development terrain service");
  await page.goto("http://localhost:5173/lab/terrain-profile");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(page.getByRole("status")).toHaveText("Real terrain ready", { timeout: 50000 });
  await page.getByRole("button", { name: "Tahoe route", exact: true }).click();
  await page.getByRole("button", { name: "Calculate profile", exact: true }).click();
  await expect(page.locator(".geo-stats")).toBeVisible({ timeout: 50000 });
  await expect(page.locator(".geo-chart polyline")).toHaveCount(1);
  await page.getByLabel("Locate sample", { exact: true }).fill("64");
  await expect(page.locator(".geo-chart p")).toContainText("1810");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("terrain-profile.csv");
  await page.screenshot({ path: info.outputPath("terrain-profile-real.png"), fullPage: true });
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.locator(".geo-chart polyline")).toHaveCount(0);
});
