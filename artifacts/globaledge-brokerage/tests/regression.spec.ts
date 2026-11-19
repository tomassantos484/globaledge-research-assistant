import { test, expect, enterDemo, submitFixture, expectAnswer, SOURCE_ID } from "./fixtures";
import { classicScrollbar, expectNoOverflow, expectReadableText, expectStaticLoading } from "./assertions";

for (const width of [320, 390, 768, 1280]) {
  for (const classic of [false, true]) {
    test(`${width}px / ${classic ? "classic scrollbar" : "default scrollbar"} / platform and brief`, async ({ page, research }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/sign-in");
      if (classic) await classicScrollbar(page);
      await page.evaluate(() => document.fonts.ready);
      await expectNoOverflow(page);
      await expectReadableText(page);
      await page.getByTestId("button-enter-demo").click();
      if (classic) await classicScrollbar(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Market Intelligence Dashboard");
      await expectNoOverflow(page);
      await expectReadableText(page);
      await page.goto("/research");
      if (classic) await classicScrollbar(page);
      await page.getByTestId("button-shortcut-amazon").click();
      await expectReadableText(page);
      await submitFixture(page);
      await expectAnswer(page);
      await page.getByTestId("button-quality-accordion").click();
      await expect(page.getByTestId("panel-quality")).toBeVisible();
      await expectNoOverflow(page);
      await expectReadableText(page);
      await page.getByTestId(`citation-${SOURCE_ID}`).first().focus();
      await page.keyboard.press("Enter");
      await expect(page.getByTestId(`card-source-${SOURCE_ID}`)).toBeFocused();
      await expectReadableText(page);
      await page.getByTestId("button-copy-answer").hover();
      await expectReadableText(page);
      // Client navigation preserves the memory-only regression fixture.
      if (width < 1024) await page.getByTestId("button-open-nav").click();
      await page.getByRole("navigation", { name: "Primary", exact: true })
        .getByRole("link", { name: "Compliance & Governance" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Compliance & Governance");
      await expectNoOverflow(page);
      await expectReadableText(page);
      expect(research.requests).toHaveLength(1);
    });
  }
}

test("Inter and both mono faces load locally with swap and no external dependencies", async ({ page }) => {
  const fontRequests: string[] = [];
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fontRequests.push(request.url());
    if (new URL(request.url()).origin !== "http://127.0.0.1:4179") externalRequests.push(request.url());
  });
  await page.goto("/sign-in");
  const faces = await page.evaluate(async () => {
    await Promise.all([
      document.fonts.load('400 16px "Inter"'),
      document.fonts.load('400 16px "IBM Plex Mono"'),
      document.fonts.load('500 16px "IBM Plex Mono"'),
    ]);
    await document.fonts.ready;
    return [...document.fonts].map((face) => ({
      family: face.family.replaceAll('"', ""), weight: face.weight, status: face.status, display: face.display,
    }));
  });
  expect(faces.map((face) => face.family).sort()).toEqual(["IBM Plex Mono", "IBM Plex Mono", "Inter"]);
  for (const face of faces) {
    expect(face.status).toBe("loaded");
    expect(face.display).toBe("swap");
  }
  expect(fontRequests).toHaveLength(3);
  for (const url of fontRequests) {
    expect(new URL(url).origin).toBe("http://127.0.0.1:4179");
    expect(new URL(url).pathname).toMatch(/^\/assets\/.+\.woff2$/);
  }
  expect(externalRequests).toEqual([]);
});

for (const initial of ["reduce", "no-preference"] as const) {
  test(`loading honors ${initial} and preference changes without reload`, async ({ page, research }) => {
    research.pause = true;
    await page.emulateMedia({ reducedMotion: initial });
    await enterDemo(page);
    await submitFixture(page);
    await expect(page.getByTestId("state-loading")).toBeVisible();
    await expect(page.getByTestId("input-research-question")).toBeDisabled();
    await expect(page.getByTestId("button-submit-question")).toBeDisabled();
    if (initial === "no-preference") {
      await expect(page.locator(".spin")).not.toHaveCSS("animation-name", "none");
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    await expectStaticLoading(page);
    await expectReadableText(page);
    await expect(page.locator(".elapsed")).not.toContainText("0s elapsed");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(page.locator(".spin")).not.toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expectStaticLoading(page);
    research.release();
    await expectAnswer(page);
  });
}

test("keyboard citations honor current motion preferences and focus the source", async ({ page }) => {
  await enterDemo(page);
  await submitFixture(page);
  await expectAnswer(page);
  await page.evaluate(() => {
    const original = Element.prototype.scrollIntoView;
    const originalFocus = HTMLElement.prototype.focus;
    const calls: ScrollIntoViewOptions[] = [];
    const focusCalls: (FocusOptions | undefined)[] = [];
    Object.assign(window, { citationScrollCalls: calls, citationFocusCalls: focusCalls });
    Element.prototype.scrollIntoView = function (options) {
      if (this.id.startsWith("source-") && typeof options === "object") calls.push(options);
      original.call(this, options);
    };
    HTMLElement.prototype.focus = function (options) {
      if (this.id.startsWith("source-")) focusCalls.push(options);
      originalFocus.call(this, options);
    };
  });
  for (const preference of ["no-preference", "reduce", "no-preference"] as const) {
    await page.emulateMedia({ reducedMotion: preference });
    await page.getByTestId(`citation-${SOURCE_ID}`).first().focus();
    await page.keyboard.press("Enter");
    const source = page.getByTestId(`card-source-${SOURCE_ID}`);
    await expect(source).toBeFocused();
    await expect(source).toHaveClass(/is-selected/);
    await expect(source).toHaveAttribute("tabindex", "-1");
  }
  expect(await page.evaluate(() =>
    (window as unknown as { citationScrollCalls: ScrollIntoViewOptions[] }).citationScrollCalls,
  )).toEqual([
    { behavior: "smooth", block: "center" },
    { behavior: "instant", block: "center" },
    { behavior: "smooth", block: "center" },
  ]);
  expect(await page.evaluate(() =>
    (window as unknown as { citationFocusCalls: FocusOptions[] }).citationFocusCalls,
  )).toEqual(Array(3).fill({ preventScroll: true }));
});

test("motion guard rejects a deliberately animated reduced-motion spinner", async ({ page, research }) => {
  research.pause = true;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enterDemo(page);
  await submitFixture(page);
  await expectStaticLoading(page);
  await page.addStyleTag({ content: `
    @keyframes regression-motion { to { transform: rotate(360deg); } }
    .app .spin { animation: regression-motion 1s linear infinite !important; }
  ` });
  await expect(page.locator(".spin")).toHaveCSS("animation-name", "regression-motion");
  await expect(expectStaticLoading(page)).rejects.toThrow(/regression-motion/);
  research.release();
  await expectAnswer(page);
});

test("print shows readable brief content without navigation", async ({ page }) => {
  await enterDemo(page);
  await submitFixture(page);
  await expectAnswer(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("text-answer")).toBeVisible();
  await expect(page.locator(".sidebar")).toBeHidden();
  await expect(page.locator(".topbar")).toBeHidden();
  await expectReadableText(page);
});
