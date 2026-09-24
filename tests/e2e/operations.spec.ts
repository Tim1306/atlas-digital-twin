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
  await expect(page).toHaveURL(/login/);
  await expect(
    page.getByRole("heading", { name: "Make campus operations visible." }),
  ).toBeVisible();
});
for (const [domain, title] of [
  ["flood", "Flood response"],
  ["fire", "Fire response"],
  ["phm", "Equipment health"],
]) {
  test(`${domain} playback, pause, closure and review`, async ({
    page,
  }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /shader|THREE.WebGLProgram/.test(message.text())
      )
        errors.push(message.text());
    });
    await login(page, "operator", `/story/${domain}`);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page).toHaveScreenshot(`story-${domain}.png`, {
      mask: [
        page.locator("canvas"),
        page.locator(".story-overlay strong"),
        page.locator(".story-overlay p").last(),
        page.locator(".story-settings>span").last(),
      ],
    });
    if (domain === "flood")
      await page
        .getByRole("button", { name: "Presentation settings", exact: true })
        .click();
    await page
      .getByRole("combobox", { name: "Scenario time", exact: true })
      .selectOption("2");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.locator("progress")).not.toHaveAttribute("value", "0");
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const stopped = await page.locator("progress").getAttribute("value");
    await page.waitForTimeout(350);
    await expect(page.locator("progress")).toHaveAttribute("value", stopped!);
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.locator(".timeline li")).toHaveCount(5, {
      timeout: 45000,
    });
    await expect(page.locator(".timeline li").last()).toContainText("Resolved");
    await expect(page.locator('[role="alert"]')).toHaveCount(0);
    await expect(page.locator(".summary-strip")).not.toContainText("—");
    await evidence(page, info, `${domain}-completed`);
    if (domain === "phm")
      await expect(page.locator(".story-overlay")).toContainText("Closed");
    await page.getByRole("link", { name: "Overview ↗", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Operational overview" }),
    ).toBeVisible();
    await expect(page.locator(".alarm-list")).toContainText("Resolved");
    expect(errors).toEqual([]);
  });
}
test("viewer cannot mutate alarms; reset and skip preserve the scenario sequence", async ({
  page,
}) => {
  await login(page, "viewer", "/story/fire");
  await expect(
    page.getByText("Read-only playback:", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start sprinklers", exact: true }),
  ).toHaveCount(0);
  for (let i = 0; i < 8; i++)
    await page.getByRole("button", { name: "Next stage", exact: true }).click();
  await expect(page.locator(".timeline li")).toHaveCount(5);
  await expect(page.locator(".story-overlay")).not.toContainText("B1");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator(".timeline li")).toHaveCount(0);
  await expect(page.locator("progress")).toHaveAttribute("value", "0");
  await page.getByRole("link", { name: "Overview ↗", exact: true }).click();
  await expect(page.locator(".alarm-list button:visible")).toHaveCount(0);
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
test("automatic quality degrades under sustained low frame rate; laboratory resolution stays independent", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (callback: FrameRequestCallback) =>
      window.setTimeout(() => callback(performance.now()), 60);
    window.cancelAnimationFrame = (id: number) => window.clearTimeout(id);
  });
  await login(page, "admin", "/story/flood");
  await page
    .getByRole("button", { name: "Presentation settings", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Quality", exact: true }),
  ).toHaveValue("low", { timeout: 20000 });
  await page.getByRole("checkbox", { name: "Automatic quality" }).uncheck();
  await page
    .getByRole("combobox", { name: "Quality", exact: true })
    .selectOption("high");
  await page.waitForTimeout(5500);
  await expect(
    page.getByRole("combobox", { name: "Quality", exact: true }),
  ).toHaveValue("high");
  await page.getByRole("link", { name: "Flood analysis", exact: true }).click();
  await expect(
    page.getByRole("slider", { name: "Resolution scale", exact: true }),
  ).toHaveValue("1");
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
  await expect(page.locator('a[href^="/lab/"]')).toHaveCount(16);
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
    .getByRole("heading", { name: "Fire response", exact: true })
    .click();
  await expect(nav).toHaveClass(/collapsed/);
  await page.getByRole("checkbox", { name: "Automatic quality" }).uncheck();
  await page
    .getByRole("combobox", { name: "Quality", exact: true })
    .selectOption("medium");
  await expect(page).toHaveScreenshot("story-day-compact.png", {
    mask: [
      page.locator("canvas"),
      page.locator(".story-overlay strong"),
      page.locator(".story-settings>span").last(),
    ],
  });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Next stage", exact: true }).click();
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

test("manual flood response waits for acknowledgement, drainage and recovery", async ({
  page,
}, info) => {
  await login(page, "operator", "/story/flood");
  await page
    .getByRole("checkbox", { name: "Manual response", exact: true })
    .check();
  await expect(
    page.getByRole("button", { name: "Next stage", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Presentation settings", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Scenario time", exact: true })
    .selectOption("2");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const acknowledge = page.getByRole("button", {
    name: "Acknowledge and locate",
    exact: true,
  });
  await expect(acknowledge).toBeEnabled();
  const stopped = await page.locator("progress").getAttribute("value");
  await page.waitForTimeout(800);
  await expect(page.locator("progress")).toHaveAttribute("value", stopped!);
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeDisabled();
  await acknowledge.click();
  const drain = page.getByRole("button", {
    name: "Start drainage pump",
    exact: true,
  });
  await expect(drain).toBeEnabled();
  await expect(page.locator(".flood-reading")).toContainText("6.2");
  await evidence(page, info, "flood-before-drainage");
  await drain.click();
  await expect(page.locator(".flood-response dl")).toContainText("Running");
  const close = page.getByRole("button", {
    name: "Verify recovery and close",
    exact: true,
  });
  await expect(close).toBeEnabled();
  await expect(page.locator(".flood-reading")).toContainText("2.4");
  await close.click();
  await expect(page.locator(".flood-result")).toContainText("6.2 m → 2.4 m");
  await expect(page.locator(".flood-response dl")).toContainText("Standby");
  await expect(page.locator(".timeline li")).toHaveCount(5);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator(".review-grid")).toHaveCount(0);
  await expect(page.locator(".flood-reading")).toContainText("2.8");
  await expect(page.locator("canvas")).toHaveCount(1);
});
