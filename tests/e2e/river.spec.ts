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
  await (
    name === "Back to overview"
      ? page.getByRole("button", { name, exact: true })
      : page.locator(".river-views").getByRole("button", { name, exact: false })
  ).click();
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
  await expect(
    page.getByRole("checkbox", { name: "Uneven wave groups" }),
  ).not.toBeChecked();
  await page.getByRole("checkbox", { name: "Uneven wave groups" }).check();
  await expect(
    page.getByRole("checkbox", { name: "Uneven wave groups" }),
  ).toBeChecked();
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
  await page.getByRole("button", { name: "Reset patrol", exact: true }).click();
  await expect(page.locator(".river-hud")).toContainText("Checkpoint 0 / 1");
  await page
    .getByRole("button", { name: "Water settings", exact: false })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Uneven wave groups" }),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: "Close settings", exact: true })
    .click();
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "河道巡检", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "模型剖切", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.getByRole("link", { name: "河道巡检", exact: true }).click();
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
  await page.getByRole("button", { name: "Start tour", exact: true }).click();
  await page.getByLabel("Tour progress", { exact: true }).fill("43");
  await expect(page.locator(".river-stage")).toHaveAttribute(
    "data-tour",
    "paused",
  );
  await expect(
    page.getByRole("button", { name: "Record observation", exact: true }),
  ).toBeDisabled();
  const inspectionBounds = await page
      .locator(".river-inspection")
      .boundingBox(),
    tourBounds = await page.locator(".river-tour").boundingBox();
  expect(inspectionBounds).not.toBeNull();
  expect(tourBounds).not.toBeNull();
  if (inspectionBounds && tourBounds)
    expect(inspectionBounds.y + inspectionBounds.height).toBeLessThanOrEqual(
      tourBounds.y,
    );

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

test("river shallow and deep reaches, tour pause resume seek and manual override", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /shader|WebGLProgram/i.test(m.text()))
      errors.push(m.text());
  });
  await enter(page);
  await page
    .getByRole("button", { name: "Switch color theme", exact: true })
    .click();
  await view(page, "Shallows");
  await expect(page.getByRole("status")).toContainText("Shallows");
  await page.screenshot({
    path: info.outputPath("river-shallows.png"),
    fullPage: true,
  });
  await view(page, "Deep pool");
  await expect(page.getByRole("status")).toContainText("Deep pool");
  await page.screenshot({
    path: info.outputPath("river-deep-pool.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Start tour", exact: true }).click();
  const stage = page.locator(".river-stage"),
    progress = page.getByLabel("Tour progress", { exact: true });
  await expect(stage).toHaveAttribute("data-tour", "playing");
  await expect
    .poll(async () => Number(await progress.inputValue()), { timeout: 15000 })
    .toBeGreaterThan(0.5);
  await page.getByRole("button", { name: "Pause tour", exact: true }).click();
  await expect(stage).toHaveAttribute("data-tour", "paused");
  const paused = await progress.inputValue();
  await page.waitForTimeout(700);
  expect(await progress.inputValue()).toBe(paused);
  await page.getByRole("button", { name: "Resume tour", exact: true }).click();
  await expect(stage).toHaveAttribute("data-tour", "playing");
  const bounds = await page.locator("canvas").boundingBox();
  expect(bounds).not.toBeNull();
  if (bounds) {
    await page.mouse.move(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      bounds.x + bounds.width / 2 + 35,
      bounds.y + bounds.height / 2,
      { steps: 5 },
    );
    await page.mouse.up();
  }
  await expect(stage).toHaveAttribute("data-tour", "paused");
  await progress.fill("33");
  await expect(page.getByRole("status")).toContainText(
    "Underwater observation",
  );
  await page.screenshot({
    path: info.outputPath("river-tour-underwater.png"),
    fullPage: true,
  });
  await progress.fill("43");
  await expect(page.getByRole("log")).toContainText("Awaiting observation");
  await progress.fill("58");
  await expect(stage).toHaveAttribute("data-tour", "complete");
  await expect(page.locator(".river-hud")).toContainText("Checkpoint 0 / 1");
  await page.getByRole("button", { name: "Replay tour", exact: true }).click();
  await expect(stage).toHaveAttribute("data-tour", "playing");
  await page.getByRole("button", { name: "Reset patrol", exact: true }).click();
  await expect(stage).toHaveAttribute("data-tour", "idle");
  await expect(page.getByLabel("Tour playback", { exact: true })).toHaveCount(
    0,
  );
  expect(errors).toEqual([]);
});
test("river automatic tour completes every reach with viewer access", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1000, height: 760 });
  await enter(page, "viewer");
  await page.getByRole("button", { name: "Start tour", exact: true }).click();
  await expect(page.locator(".river-stage")).toHaveAttribute(
    "data-tour",
    "playing",
  );
  await expect(page.locator(".river-stage")).toHaveAttribute(
    "data-tour",
    "complete",
    { timeout: 80000 },
  );
  await expect(page.getByLabel("Tour progress", { exact: true })).toHaveValue(
    "58",
  );
  await expect(page.locator(".river-hud")).toContainText("Checkpoint 0 / 1");
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("river patrol infrastructure and issue response change the scene", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await enter(page);
  await expect(page).toHaveURL(/\/story\/river-patrol$/);
  await expect(page.locator(".river-workbench")).toBeHidden();
  const canvasBounds = await page.locator("canvas").boundingBox();
  expect(canvasBounds!.height).toBeGreaterThan(
    page.viewportSize()!.height * 0.7,
  );
  await expect(
    page.getByRole("link", { name: "River patrol", exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: "River patrol", exact: true }),
  ).toBeVisible();
  for (const [name, file] of [
    ["Bank inspection", "patrol-bank"],
    ["Inspect outfall", "patrol-outfall"],
    ["Gauging station", "patrol-station"],
    ["Inspect pier", "patrol-pier"],
  ]) {
    await view(page, name);
    await page.locator(".river-stage").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(`${file}.png`),
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: /^Patrol tasks/ }).click();
  for (const code of ["B-01", "F-02", "O-03", "P-02"]) {
    await page
      .locator(".river-case-list button")
      .filter({ hasText: code })
      .click();
    await expect(page.locator(".river-case-action button")).toHaveText(
      "Record issue",
    );
    for (const label of [
      "Record issue",
      "Dispatch work",
      "Complete work",
      "Verify and archive",
    ]) {
      await page
        .locator(".river-case-action button")
        .filter({ hasText: label })
        .click();
    }
    await expect(page.locator(".river-case-action button")).toBeDisabled();
    await expect(page.locator(".river-case-log li")).toHaveCount(4);
  }
  await expect(page.locator(".river-task-heading")).toContainText(
    "Archived 4 / 4",
  );
  await page
    .getByRole("button", { name: "Close patrol tasks", exact: true })
    .click();
  await view(page, "Bank inspection");
  await page.screenshot({
    path: info.outputPath("patrol-bank-restored.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Reset patrol", exact: true }).click();
  await page.getByRole("button", { name: /^Patrol tasks/ }).click();
  await expect(page.locator(".river-task-heading")).toContainText(
    "Archived 0 / 4",
  );
  await expect(page.locator(".river-case-log li")).toHaveCount(0);
  expect(errors).toEqual([]);
});
