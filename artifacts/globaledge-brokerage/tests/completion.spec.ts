import { resolve } from "node:path";
import { test, expect, enterDemo, submitFixture, expectAnswer, QUESTION } from "./fixtures";
import { classicScrollbar, expectNoOverflow } from "./assertions";

test("research continues across navigation and opens its completed brief", async ({ page, research }) => {
  research.pause = true;
  await enterDemo(page);
  await submitFixture(page);
  await expect(page.getByTestId("state-loading")).toBeVisible();
  await page.getByTestId("link-nav-dashboard").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Market Intelligence Dashboard");
  await expect(page.getByText("A research request is running.", { exact: false })).toBeVisible();
  research.release();
  const activity = page.getByTestId("list-recent-activity");
  await expect(activity).toContainText(QUESTION);
  await expect(activity).toContainText("Completed");
  await activity.getByRole("link", { name: QUESTION, exact: true }).click();
  await expectAnswer(page);
  expect(research.requests).toHaveLength(1);
});

test("preferences persist and demonstration roles change accessible pages honestly", async ({ page }) => {
  await enterDemo(page, "/settings");
  await expect(page.locator(".app")).toHaveAttribute("data-density", "comfortable");
  await page.getByTestId("switch-density").click();
  await page.getByTestId("toggle-default-news").click();
  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute("data-density", "compact");
  await expect(page.getByTestId("toggle-default-news")).toHaveAttribute("aria-pressed", "false");
  await page.getByTestId("link-nav-research").click();
  await expect(page.getByTestId("toggle-source-news")).toHaveAttribute("aria-pressed", "false");

  await page.getByTestId("link-nav-settings").click();
  await page.getByTestId("option-settings-role-lead").click();
  await expect(page.getByTestId("text-profile-name")).toHaveText("Marcus Oyelaran");
  await page.getByTestId("link-nav-dashboard").click();
  await expect(page.getByTestId("state-team-empty")).toBeVisible();
  await page.getByTestId("link-nav-saved").click();
  await expect(page.getByRole("heading", { name: "Shared Briefs", exact: true })).toBeVisible();

  await page.getByTestId("button-profile-menu").click();
  await page.getByTestId("menu-role-compliance").click();
  await expect(page.getByTestId("link-nav-research")).toHaveCount(0);
  await expect(page.getByTestId("link-nav-saved")).toHaveCount(0);
  await page.goto("/research");
  await expect(page.getByTestId("state-restricted")).toBeVisible();
  await expect(page.getByTestId("input-research-question")).toHaveCount(0);
  await expect(page.getByTestId("state-restricted")).toContainText("not enforced permissions");
  await page.getByTestId("link-nav-governance").click();
  await expect(page.getByTestId("state-audit-empty")).toBeVisible();
  await page.getByTestId("link-nav-settings").click();
  await page.getByTestId("button-sign-out").click();
  await expect(page.getByTestId("notice-demo-access")).toBeVisible();
  await expect(page.getByTestId("input-password")).toBeDisabled();
});

test("populated dashboard reflows without dead space and drawer restores focus", async ({ page }) => {
  await enterDemo(page);
  await submitFixture(page);
  await expectAnswer(page);
  await page.getByTestId("link-nav-dashboard").click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  const activityPanel = page.locator(".panel").filter({
    has: page.getByRole("heading", { name: "Research Activity", exact: true }),
  });
  const quickPanel = page.locator(".panel").filter({
    has: page.getByRole("heading", { name: "Quick Research", exact: true }),
  });
  const activityBox = await activityPanel.boundingBox();
  const quickBox = await quickPanel.boundingBox();
  expect(activityBox).not.toBeNull();
  expect(quickBox).not.toBeNull();
  expect(quickBox!.y - activityBox!.y - activityBox!.height).toBeLessThanOrEqual(24);
  await expectNoOverflow(page);
  await page.screenshot({
    path: resolve("../../generated-artifacts/globaledge-redesign-review/desktop-1440x1000-dashboard.png"),
  });

  await page.setViewportSize({ width: 320, height: 700 });
  await classicScrollbar(page);
  await expectNoOverflow(page);
  const activity = page.getByTestId("list-recent-activity");
  await expect(activity).toContainText("Completed");
  await expect(activity.locator("time")).toBeVisible();
  await expect(activity).toHaveJSProperty("scrollWidth", await activity.evaluate((el) => el.clientWidth));
  await page.screenshot({
    path: resolve("../../generated-artifacts/globaledge-redesign-review/mobile-320x700-dashboard.png"),
  });

  await page.setViewportSize({ width: 390, height: 844 });
  const opener = page.getByTestId("button-open-nav");
  await opener.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await page.getByRole("dialog").getByTestId("link-nav-research").click();
  await expect(page.getByTestId("text-page-title")).toHaveText("Research Workspace");
  await expect(page.getByTestId("text-page-title")).toBeFocused();
  await expectNoOverflow(page);
  await page.screenshot({
    path: resolve("../../generated-artifacts/globaledge-redesign-review/mobile-390x844-workspace.png"),
  });
});
