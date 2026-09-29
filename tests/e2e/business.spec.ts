import { test, expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
async function login(page: Page, domain: string, role = "operator") {
  await page.goto("/story/" + domain);
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.locator(`input[value="${role}"]`).check();
  await page.getByRole("button", { name: /Enter operations center/ }).click();
  await expect(page.locator(".ops-canvas")).toHaveAttribute(
    "data-rendered",
    "true",
  );
}
async function screenshot(page: Page, info: TestInfo, name: string) {
  await info.attach(name, {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
}
const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /shader|WebGLProgram/.test(m.text()))
      list.push(m.text());
  });
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));
for (const [domain, title] of [
  ["flood", "Flood · Water command"],
  ["fire", "Fire · Emergency command"],
  ["phm", "Equipment · Health diagnostics"],
  ["basin", "Basin · Flood coordination"],
  ["district-fire", "District · Fire coordination"],
]) {
  test(`${domain} new scene and automatic business closure`, async ({
    page,
  }, info) => {
    await login(page, domain);
    if (domain === "basin") {
      await page
        .getByRole("combobox", { name: "Release plan" })
        .selectOption("early");
    }
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page).toHaveScreenshot(`business-${domain}.png`, {
      mask: [
        ...(["flood", "basin", "district-fire"].includes(domain)
          ? []
          : [page.locator(".ops-canvas")]),
        page.locator(".ops-time"),
      ],
      stylePath: ["flood", "basin", "district-fire"].includes(domain)
        ? "tests/e2e/basin-screenshot.css"
        : undefined,
    });
    await page.getByRole("button", { name: /Presentation settings/ }).click();
    await page
      .getByRole("combobox", { name: "Scenario time" })
      .selectOption("2");
    await page.getByRole("button", { name: /▶ Play/ }).click();
    await expect(page.locator(".ops-log li")).toHaveCount(1);
    await page.getByRole("button", { name: /Pause/ }).click();
    const paused = await page.locator(".ops-time").innerText();
    await page.waitForTimeout(400);
    await expect(page.locator(".ops-time")).toHaveText(paused);
    await page.getByRole("button", { name: /▶ Play/ }).click();
    await expect(page.locator(".ops-review")).toBeVisible({ timeout: 30000 });
    if (domain === "basin") {
      await expect(page.locator(".ops-regional")).toContainText("120 / 120");
      await expect(page.locator(".ops-review")).toContainText("1.65");
      await expect(
        page.getByRole("combobox", { name: "Release plan" }),
      ).toBeDisabled();
    }
    if (domain === "district-fire") {
      await expect(page.locator(".ops-regional")).toContainText("180 / 180");
      await expect(page.locator(".ops-regional")).toContainText("4 / 4");
    }
    await expect(page.locator(".ops-log li")).toHaveCount(6);
    await expect(page.locator(".ops-review-metrics")).not.toContainText("—");
    await screenshot(page, info, domain + "-completed");
    await page.getByRole("link", { name: /View operational overview/ }).click();
    await expect(page.locator(".alarm-list")).toContainText("Resolved");
  });
  test(`${domain} manual decisions, scene detail and reset`, async ({
    page,
  }, info) => {
    await login(page, domain);
    await page
      .getByRole("checkbox", { name: "Manual response", exact: true })
      .check();
    if (domain === "flood")
      await page
        .getByRole("combobox", { name: "Dispatch plan" })
        .selectOption("pump");
    await expect(page.getByRole("button", { name: /Next stage/ })).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: /Presentation settings/ }).click();
    await page
      .getByRole("combobox", { name: "Scenario time" })
      .selectOption("2");
    await page.getByRole("button", { name: /▶ Play/ }).click();
    const ack = page.getByRole("button", { name: /Acknowledge incident/ });
    await expect(ack).toBeEnabled();
    const paused = await page.locator(".ops-time").innerText();
    await page.waitForTimeout(350);
    await expect(page.locator(".ops-time")).toHaveText(paused);
    await screenshot(page, info, domain + "-alert");
    await ack.click();
    const response = page.locator(".ops-action-box button");
    await expect(response).toBeEnabled();
    await expect(page.locator(".ops-log li")).toHaveCount(3);
    await response.click();
    await expect(page.locator(".ops-log li")).toHaveCount(4);
    await page.waitForTimeout(2300);
    await screenshot(page, info, domain + "-response");
    await expect(
      page.getByRole("button", { name: /Verify and close/ }),
    ).toBeEnabled();
    await expect(page.locator(".ops-review")).toHaveCount(0);
    await page.getByRole("button", { name: /Verify and close/ }).click();
    await expect(page.locator(".ops-review")).toBeVisible();
    if (domain === "flood") {
      await expect(page.locator(".ops-review")).toContainText(
        "Pump-led drainage",
      );
      await expect(page.locator(".ops-regional")).toContainText("60 / 60");
      await expect(page.locator(".ops-regional")).toContainText("0.00 m");
    }
    await page.getByRole("button", { name: /Reset/ }).click();
    await expect(page.locator(".ops-log li")).toHaveCount(0);
    await expect(page.locator(".ops-review")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(1);
    if (domain === "basin") {
      await expect(
        page.getByRole("combobox", { name: "Release plan" }),
      ).toHaveValue("staged");
      await expect(page.locator(".ops-regional")).toContainText("0 / 120");
    }
    if (domain === "district-fire") {
      const cutaway = page.getByRole("button", {
        name: "Building cutaway",
        exact: true,
      });
      await expect(cutaway).toHaveAttribute("aria-pressed", "false");
      await cutaway.click();
      await expect(cutaway).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator(".ops-regional")).toContainText("0 / 180");
    }
    await page.getByRole("button", { name: "Top", exact: true }).click();
    await page.getByRole("button", { name: "Overview", exact: true }).click();
  });
}
test("viewer playback is read only and all five scenes switch cleanly", async ({
  page,
}) => {
  await login(page, "flood", "viewer");
  for (const domain of ["flood", "fire", "phm", "basin", "district-fire"]) {
    await page.locator(`.ops-domain-tabs a[href="/story/${domain}"]`).click();
    await expect(page.locator(".ops-canvas")).toHaveAttribute(
      "data-rendered",
      "true",
    );
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(
      page.getByRole("checkbox", { name: "Manual response" }),
    ).toHaveCount(0);
    for (let i = 0; i < 6; i++)
      await page.getByRole("button", { name: /Next stage/ }).click();
    await expect(page.locator(".ops-review")).toBeVisible();
  }
  await page.getByRole("link", { name: /View operational overview/ }).click();
  await expect(page.locator(".alarm-list button:visible")).toHaveCount(0);
});
test("business renderer degrades under slow frames and respects manual quality", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (callback: FrameRequestCallback) =>
      window.setTimeout(() => callback(performance.now()), 60);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await login(page, "phm");
  await page.getByRole("button", { name: /Presentation settings/ }).click();
  const quality = page.getByRole("combobox", { name: "Quality", exact: true });
  await expect(quality).toHaveValue("low", { timeout: 20000 });
  await page.getByRole("checkbox", { name: "Automatic quality" }).uncheck();
  await quality.selectOption("high");
  await page.waitForTimeout(5500);
  await expect(quality).toHaveValue("high");
  await page.getByRole("link", { name: "Flood analysis", exact: true }).click();
  await expect(
    page.getByRole("slider", { name: "Resolution scale", exact: true }),
  ).toHaveValue("1");
});

test("basin storage diversion retains water while the city recovers", async ({
  page,
}, info) => {
  await login(page, "basin");
  await page.screenshot({
    path: info.outputPath("basin-overview.png"),
    fullPage: true,
  });
  await page
    .getByRole("combobox", { name: "Release plan" })
    .selectOption("storage");
  await expect(page.locator(".ops-regional")).toContainText("0.42 m");
  await page
    .getByRole("button", { name: "Riverside city", exact: true })
    .click();
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: /Next stage/ }).click();
  await expect(
    page.getByRole("combobox", { name: "Release plan" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: /▶ Play/ }).click();
  await expect(page.locator(".ops-regional")).toContainText("1.30 m", {
    timeout: 15000,
  });
  await page.getByRole("button", { name: /Pause/ }).click();
  await page
    .getByRole("button", { name: "Flood storage area", exact: true })
    .click();
  await page.waitForTimeout(1700);
  await page.screenshot({
    path: info.outputPath("basin-storage.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: /▶ Play/ }).click();
  await expect(page.locator(".ops-review")).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".ops-regional")).toContainText("120 / 120");
  await expect(page.locator(".ops-regional")).toContainText("0.00 m");
  await expect(page.locator(".ops-regional")).toContainText("1.30 m");
  await expect(page.locator(".ops-review")).toContainText("Flood storage");
  await page.getByRole("button", { name: /Reset/ }).click();
  await expect(
    page.getByRole("combobox", { name: "Release plan" }),
  ).toHaveValue("staged");
  await expect(page.locator(".ops-regional")).not.toContainText("1.30 m");
});

test("district joint rescue shows water, aerial deployment and complete accountability", async ({
  page,
}, info) => {
  await login(page, "district-fire");
  await page.screenshot({
    path: info.outputPath("district-overview.png"),
    fullPage: true,
  });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: /Next stage/ }).click();
  await page.getByRole("button", { name: /▶ Play/ }).click();
  const metrics = page.locator(".ops-regional");
  await expect(metrics).toContainText("2 / 2");
  await page.getByRole("button", { name: /Pause/ }).click();
  await expect(metrics).toContainText("Deployed");
  await page.getByRole("button", { name: "Fireground", exact: true }).click();
  await page.waitForTimeout(1700);
  await page.screenshot({
    path: info.outputPath("district-rescue.png"),
    fullPage: true,
  });
  const paused = await metrics.innerText();
  await page.waitForTimeout(400);
  await expect(metrics).toHaveText(paused, { useInnerText: true });
  await page
    .getByRole("button", { name: "Assembly plaza", exact: true })
    .click();
  await page.getByRole("button", { name: /▶ Play/ }).click();
  await expect(page.locator(".ops-review")).toBeVisible({ timeout: 30000 });
  await expect(metrics).toContainText("180 / 180");
  await expect(metrics).toContainText("12 / 12");
  await expect(metrics).toContainText("4 / 4");
  await expect(metrics).toContainText("0 / 2");
  await page.getByRole("button", { name: /Reset/ }).click();
  await expect(metrics).toContainText("0 / 180");
  await expect(metrics).toContainText("0 / 12");
  await expect(metrics).toContainText("0 / 4");
  await expect(metrics).toContainText("Standby");
});

test("water-city coordinated storage drains the passage and retains park water", async ({
  page,
}, info) => {
  await login(page, "flood");
  await page.screenshot({
    path: info.outputPath("water-city-overview.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: /Presentation settings/ }).click();
  const waves = page.getByRole("combobox", { name: "Wave speed", exact: true });
  await expect(waves).toHaveValue("2");
  await waves.selectOption("0");
  await expect(waves).toHaveValue("0");
  await waves.selectOption("4");
  await expect(waves).toHaveValue("4");
  await page.getByRole("button", { name: /Presentation settings/ }).click();
  const plan = page.getByRole("combobox", { name: "Dispatch plan" });
  await expect(plan).toHaveValue("balanced");
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: /Next stage/ }).click();
  await expect(plan).toBeDisabled();
  await page.getByRole("button", { name: /▶ Play/ }).click();
  const metrics = page.locator(".ops-regional");
  await expect(metrics).toContainText("1.60 m");
  await page.getByRole("button", { name: /Pause/ }).click();
  await expect(metrics).toContainText("3 / 3");
  await expect(metrics).toContainText("54 m³/s");
  await page.getByRole("button", { name: "Storage park", exact: true }).click();
  await page.waitForTimeout(1700);
  await page.screenshot({
    path: info.outputPath("water-city-storage.png"),
    fullPage: true,
  });
  const paused = await metrics.innerText();
  await page.waitForTimeout(400);
  await expect(metrics).toHaveText(paused, { useInnerText: true });
  await page
    .getByRole("button", { name: "Low-lying passage", exact: true })
    .click();
  await page.getByRole("button", { name: /▶ Play/ }).click();
  await expect(page.locator(".ops-review")).toBeVisible({ timeout: 30000 });
  await expect(metrics).toContainText("60 / 60");
  await expect(metrics).toContainText("0.00 m");
  await expect(metrics).toContainText("1.60 m");
  await expect(metrics).toContainText("Closed");
  await expect(metrics).toContainText("0 / 3");
  await page.getByRole("button", { name: /Reset/ }).click();
  await expect(metrics).toContainText("Open");
  await expect(metrics).toContainText("0 / 60");
  await expect(plan).toBeEnabled();
});

test("water reflections and outlet ripples render across quality levels", async ({ page }, info) => {
  await login(page, "flood");
  await page.getByRole("button", { name: /Presentation settings/ }).click();
  await page.getByRole("checkbox", { name: "Automatic quality", exact: true }).uncheck();
  const quality = page.getByRole("combobox", { name: "Quality", exact: true });
  await quality.selectOption("high");
  await page.getByRole("button", { name: /03 \/ DRAINAGE STATION/ }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: info.outputPath("water-reflections.png"), fullPage: true });
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: /Next stage/ }).click();
  await page.getByRole("button", { name: /▶ Play/ }).click();
  await expect(page.locator(".ops-regional")).toContainText("3 / 3");
  await page.getByRole("button", { name: /Pause/ }).click();
  await page.getByRole("button", { name: /03 \/ DRAINAGE STATION/ }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: info.outputPath("water-outlet-ripples.png"), fullPage: true });
  await quality.selectOption("low");
  await page.waitForTimeout(400);
  await expect(page.locator(".ops-canvas")).toHaveAttribute("data-rendered", "true");
  await quality.selectOption("medium");
  await page.waitForTimeout(400);
  await quality.selectOption("high");
  await page.waitForTimeout(400);
  await expect(quality).toHaveValue("high");
  await page.getByRole("link", { name: "Fire", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.getByRole("link", { name: "Flood", exact: true }).click();
  await expect(page.locator(".ops-canvas")).toHaveAttribute("data-rendered", "true");
  await expect(page.locator("canvas")).toHaveCount(1);
});
