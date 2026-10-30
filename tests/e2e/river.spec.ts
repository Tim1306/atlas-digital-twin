import { test, expect, type Page } from "@playwright/test";
async function enter(page: Page, role = "admin") {
  await page.goto("/lab/river-water");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.locator(`input[value="${role}"]`).check();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(page.getByRole("status")).toContainText(
    "Above-water observation",
    { timeout: 30000 },
  );
}
async function view(page: Page, name: string) {
  await page.getByRole("button", { name, exact: false }).click();
  await expect(page.locator(".river-stage")).toHaveAttribute(
    "data-moving",
    "false",
    { timeout: 30000 },
  );
}
test("river water above and below, settings, inspection and scene cleanup", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /shader|WebGLProgram|framebuffer/i.test(m.text())
    )
      errors.push(m.text());
  });
  await enter(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Switch color theme", exact: true })
    .click();
  await view(page, "Water surface");
  await page.screenshot({
    path: info.outputPath("river-surface.png"),
    fullPage: true,
  });
  const first = await page.locator("canvas").screenshot();
  await page.waitForTimeout(600);
  const second = await page.locator("canvas").screenshot();
  expect(first.equals(second)).toBe(false);
  await view(page, "Go underwater");
  await expect(page.getByRole("status")).toContainText(
    "Underwater observation",
  );
  await page.screenshot({
    path: info.outputPath("river-underwater.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Water settings", exact: false })
    .click();
  await page.getByLabel("Water level offset", { exact: true }).fill("2");
  await page.getByLabel("Flow speed", { exact: true }).fill("0");
  await page.getByLabel("Ripple strength", { exact: true }).fill("1.5");
  await page.getByLabel("Turbidity", { exact: true }).fill("0.8");
  await expect(page.locator(".river-settings output")).toHaveText([
    "2.0 m",
    "0.0×",
    "1.5×",
    "80%",
  ]);
  await page
    .getByRole("button", { name: "Close settings", exact: true })
    .click();
  await view(page, "Inspect pier");
  await expect(page.getByRole("status")).toContainText(
    "Underwater observation",
  );
  await page
    .getByRole("button", { name: "Record observation", exact: true })
    .click();
  await expect(page.getByRole("log")).toContainText("Recorded");
  await expect(page.locator(".river-hud")).toContainText(
    "Checkpoint 1 / 1 recorded",
  );
  await page.screenshot({
    path: info.outputPath("river-pier.png"),
    fullPage: true,
  });
  await view(page, "Back to overview");
  await expect(page.getByRole("status")).toContainText(
    "Above-water observation",
  );
  await page
    .getByRole("button", { name: "Reset experiment", exact: true })
    .click();
  await expect(page.locator(".river-hud")).toContainText("Checkpoint 0 / 1");
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "河流水面与水下", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "模型剖切", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.getByRole("link", { name: "河流水面与水下", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("水上观察");
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});
test("river viewer stays read only and narrow settings remain reachable", async ({
  page,
}) => {
  await enter(page, "viewer");
  await page.setViewportSize({ width: 620, height: 900 });
  await view(page, "Inspect pier");
  await expect(
    page.getByRole("button", { name: "Record observation", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Water settings", exact: false })
    .click();
  await expect(page.getByLabel("Turbidity", { exact: true })).toBeVisible();
  const overflow = await page
    .locator("html")
    .evaluate((e) => e.scrollWidth > e.clientWidth);
  expect(overflow).toBe(false);
  await page
    .getByRole("button", { name: "Close settings", exact: true })
    .click();
  await view(page, "Back to overview");
});
