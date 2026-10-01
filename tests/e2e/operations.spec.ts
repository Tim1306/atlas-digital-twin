import { test, expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /shader|THREE.WebGLProgram/i.test(message.text())
    )
      errors.push(message.text());
  });
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page)).toEqual([]);
});
async function login(page: Page, role = "admin", path = "/dashboard") {
  await page.goto(path);
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.locator(`input[value="${role}"]`).check();
  await page
    .getByRole("button", { name: "Enter operations center", exact: false })
    .click();
  await expect(page).not.toHaveURL(/login/);
}
async function evidence(page: Page, info: TestInfo, name: string) {
  await info.attach(name, {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
}
test("login, session guard and bilingual dashboard presentation", async ({
  page,
}, info) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login\?redirect/);
  await expect(page).toHaveScreenshot("login-zh.png");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Make campus operations visible." }),
  ).toBeVisible();
  await expect(page).toHaveScreenshot("login-en.png");
  await page
    .getByRole("button", { name: "Enter operations center", exact: false })
    .click();
  await expect(page.locator(".data-card")).toHaveCount(6);
  await expect(page.locator(".chart svg")).toHaveCount(5);
  await page.getByRole("checkbox", { name: "Guided presentation" }).check();
  await expect(page.locator(".spotlight")).toHaveCount(1);
  await page
    .getByRole("button", {
      name: "How to read this chart Water level",
      exact: true,
    })
    .click();
  await expect(page.locator(".chart-help")).toContainText("4m");
  await evidence(page, info, "dashboard-live");
  await page.getByRole("checkbox", { name: "Guided presentation" }).uncheck();
  await expect(page).toHaveScreenshot("dashboard.png", {
    mask: [
      page.locator(".summary-strip"),
      page.locator(".kpi-strip"),
      page.locator(".chart"),
      page.locator(".data-card>strong"),
      page.locator(".alarm-list"),
    ],
  });
  await page.reload();
  await expect(page).not.toHaveURL(/login/);
  await page.getByRole("button", { name: /Sign out/ }).click();
  await expect(page).toHaveURL(/login/);
  await expect(
    page.getByRole("heading", { name: "Make campus operations visible." }),
  ).toBeVisible();
});
test("all laboratory routes retain one canvas and English descriptions", async ({
  page,
}, info) => {
  await login(page, "admin", "/#flood");
  await expect(page).toHaveURL(/\/lab\/flood$/);
  await expect(
    page.getByRole("heading", { name: "Flood analysis 03", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Calculate inundation", exact: true })
    .click();
  await expect(page.locator(".analysis-card")).toContainText(
    "Real terrain is required",
  );
  const paths = await page
    .locator('a[href^="/lab/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
  for (const path of paths) {
    await page.locator(`a[href="${path}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page.locator(".loading-skeleton")).toHaveCount(0);
    const text = await page.locator(".route-content").innerText();
    expect(text.replace("中文", "")).not.toMatch(/[\u4e00-\u9fff]/);
  }
  for (const path of ["/lab/flood", "/lab/heatmap", "/lab/explode"]) {
    await page.locator(`a[href="${path}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page.locator(".loading-skeleton")).toHaveCount(0);
    await evidence(page, info, path.slice(5));
    await expect(page).toHaveScreenshot(`lab-${path.slice(5)}.png`, {
      mask: [
        page.locator("canvas"),
        page.locator(".statusbar"),
        page.locator(".resource-bar"),
        page.locator(".analysis-card"),
      ],
    });
  }
});
test("global themes, compact navigation and persisted preferences", async ({
  page,
}, info) => {
  await login(page);
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "night");
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(root).toHaveAttribute("data-theme", "day");
  await expect(page.locator(".enterprise-header")).toContainText(
    "Spatial Visualization Lab",
  );
  await expect(page).toHaveScreenshot("dashboard-day.png", {
    mask: [
      page.locator(".summary-strip"),
      page.locator(".kpi-strip"),
      page.locator(".chart"),
      page.locator(".alarm-list"),
    ],
  });
  await page
    .getByRole("button", { name: "Collapse navigation", exact: true })
    .click();
  await page.mouse.move(600, 100);
  const nav = page.locator(".enterprise-nav");
  await expect(nav).toHaveClass(/collapsed/);
  await expect(nav).toHaveCSS("width", "64px");
  await expect(page.locator('a[href^="/lab/"]')).toHaveCount(19);
  await nav.hover();
  await expect(nav).not.toHaveClass(/collapsed/);
  await page.mouse.move(600, 100);
  await expect(nav).toHaveClass(/collapsed/);
  await page.locator('a[href="/story/fire"]').focus();
  await expect(nav).not.toHaveClass(/collapsed/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/story\/fire$/);
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.mouse.move(700, 100);
  await page
    .getByRole("heading", { name: "Fire · Emergency command", exact: true })
    .click();
  await expect(nav).toHaveClass(/collapsed/);
  await page.getByRole("button", { name: /Presentation settings/ }).click();
  await page.getByRole("checkbox", { name: "Automatic quality" }).uncheck();
  await page
    .getByRole("combobox", { name: "Quality", exact: true })
    .selectOption("medium");
  await expect(page).toHaveScreenshot("story-day-compact.png", {
    mask: [
      page.locator(".ops-canvas"),
      page.locator(".ops-time"),
      page.locator(".ops-telemetry strong"),
      page.locator(".ops-settings>span").last(),
    ],
  });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: /Next stage/ }).click();
  await page.waitForTimeout(3200);
  await evidence(page, info, "fire-particles-day");
  await page.locator("canvas").evaluate((canvas) => {
    canvas.dataset.themeProbe = "retained";
  });
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(root).toHaveAttribute("data-theme", "night");
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-theme-probe",
    "retained",
  );
  await page.waitForTimeout(2000);
  await evidence(page, info, "fire-particles-night");
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await page.reload();
  await expect(page).not.toHaveURL(/login/);
  await page.getByRole("button", { name: /Sign out/ }).click();
  await expect(page).toHaveURL(/login/);
  await expect(root).toHaveAttribute("data-theme", "day");
  await expect(page).toHaveScreenshot("login-day.png");
  await page
    .getByRole("button", { name: "Enter operations center", exact: false })
    .click();
  await expect(nav).toHaveClass(/collapsed/);
  await page
    .getByRole("button", { name: "Expand navigation", exact: true })
    .click();
  await expect(nav).not.toHaveClass(/collapsed/);
  await page.setViewportSize({ width: 1100, height: 700 });
  const scrollable = await nav.evaluate(
    (element) => element.scrollHeight > element.clientHeight,
  );
  expect(scrollable).toBe(true);
  await page.locator('a[href="/lab/stress"]').scrollIntoViewIfNeeded();
  await expect(page.locator('a[href="/lab/stress"]')).toBeVisible();
  await page.locator('a[href="/lab/campus"]').click();
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(
    page.getByRole("checkbox", { name: "Night mode", exact: true }),
  ).not.toBeChecked();
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Night mode", exact: true }),
  ).toBeChecked();
  await page.locator('a[href="/lab/flood"]').click();
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(root).toHaveAttribute("data-theme", "day");
  await evidence(page, info, "cesium-day");
  await expect(page).toHaveScreenshot("lab-day.png", {
    mask: [
      page.locator("canvas"),
      page.locator(".statusbar"),
      page.locator(".resource-bar"),
      page.locator(".analysis-card"),
    ],
  });
  await expect(page.locator('[role="alert"]')).toHaveCount(0);
});


test("session survives refresh but a fresh window requires login", async ({ page, context }) => {
  await login(page, "viewer");
  await page.reload();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole("button", { name: /viewer.*Sign out/ })).toBeVisible();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto("/dashboard");
  await expect(reopened).toHaveURL(/login/);
  await expect(reopened.locator('input[value="viewer"]')).toBeVisible();
  await reopened.close();
});
