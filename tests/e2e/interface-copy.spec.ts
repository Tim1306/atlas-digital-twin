import { test, expect } from "@playwright/test";

test("navigation, business pages and laboratory copy use operational labels", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.locator("body")).not.toContainText(/演示|示例/);
  await page
    .getByRole("button", { name: "进入运营中心", exact: false })
    .click();
  for (const route of [
    "/dashboard",
    "/story/flood",
    "/story/fire",
    "/story/phm",
    "/story/basin",
    "/story/district-fire",
    "/lab/campus",
    "/lab/model-section",
    "/story/river-patrol",
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(new RegExp(`${route}$`));
    await expect(page.locator(".route-content")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/演示|示例/);
    await page.getByRole("button", { name: "English", exact: true }).click();
    await expect(page.locator("body")).not.toContainText(
      /\bdemo\b|demonstrat/i,
    );
    await page.getByRole("button", { name: "中文", exact: true }).click();
  }
});
