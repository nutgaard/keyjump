import { expect, hintNumberFor, test, visibleHints } from "./extension";

test.describe("Visibility", () => {
  test("only Targets visible in the viewport get Hints", async ({ page }) => {
    await page.goto("/visibility.html");
    await page.keyboard.press(",");

    await expect(visibleHints(page)).toHaveText(["1", "2"]);
    expect(await hintNumberFor(page, page.locator("#visible"))).toBe(1);
    expect(await hintNumberFor(page, page.locator("#zero-no-clip"))).toBe(2);
  });
});

test.describe("Reading order", () => {
  test("Hints are numbered top to bottom, then left to right, regardless of DOM order", async ({ page }) => {
    await page.goto("/reading-order.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(7);

    // Rows: header; side-1 and main-1; side-2 and main-2; card-b and card-a.
    const expected = ["#header", "#side-1", "#main-1", "#side-2", "#main-2", "#card-b", "#card-a"];
    for (const [i, selector] of expected.entries()) {
      expect(await hintNumberFor(page, page.locator(selector)), selector).toBe(i + 1);
    }
  });
});

test.describe("Renumbering", () => {
  test("scrolling during Hint mode shows Hints for newly visible Targets, numbered from 1 in reading order", async ({
    page,
  }) => {
    await page.goto("/long-page.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();
    expect(await hintNumberFor(page, page.locator("#r0c0"))).toBe(1);

    // Row 40 starts at y = 2000; scroll so it sits at y = 10, away from any earlier Hint position.
    await page.evaluate(() => window.scrollTo(0, 1990));

    await expect.poll(() => hintNumberFor(page, page.locator("#r40c0")).catch(() => undefined)).toBe(1);
    expect(await hintNumberFor(page, page.locator("#r40c1"))).toBe(2);
    expect(await hintNumberFor(page, page.locator("#r41c0"))).toBe(4);
    await expect(page.locator("#r0c0")).not.toBeInViewport();
  });

  test("a number typed before scrolling still filters the Hints after renumbering", async ({ page }) => {
    await page.goto("/long-page.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();
    await page.keyboard.press("2");
    await expect(visibleHints(page).first()).toHaveText("2");

    await page.evaluate(() => window.scrollTo(0, 1990));

    await expect.poll(() => hintNumberFor(page, page.locator("#r40c1")).catch(() => undefined)).toBe(2);
    const shown = await visibleHints(page).allTextContents();
    expect(shown.length).toBeGreaterThan(1);
    expect(shown.every((n) => n.startsWith("2"))).toBe(true);

    await page.keyboard.press("Enter");
    await expect(page.locator("#log")).toHaveText("r40c1");
  });

  test("renumbering never Picks, even when the typed number can no longer grow", async ({ page }) => {
    await page.goto("/long-page.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();
    // 3 buttons per 50px row: well over 20 Hints, so `2` could still grow into 20-something.
    await page.keyboard.press("2");
    await expect(visibleHints(page).first()).toHaveText("2");

    // Rows 0-5 only: 18 Hints, so `2` can no longer grow.
    await page.setViewportSize({ width: 1280, height: 300 });

    // Hint mode stays active with `2` still filtering, and nothing was clicked.
    await expect(visibleHints(page)).toHaveText(["2"]);
    await expect(page.locator("#log")).toHaveText("");

    // Only a key press Picks.
    await page.keyboard.press("Enter");
    await expect(page.locator("#log")).toHaveText("r0c1");
  });

  test("a typed number that matches no Hint after renumbering is dropped", async ({ page }) => {
    await page.goto("/long-page.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();
    await page.keyboard.press("4");
    await expect(visibleHints(page).first()).toHaveText("4");

    // Row 0 only: 3 Hints, none of them 4.
    await page.setViewportSize({ width: 1280, height: 40 });

    await expect(visibleHints(page)).toHaveText(["1", "2", "3"]);
    await page.keyboard.press("Enter");
    await expect(visibleHints(page)).toHaveCount(3);
    await expect(page.locator("#log")).toHaveText("");
  });

  test("resizing during Hint mode renumbers the Hints", async ({ page }) => {
    await page.goto("/long-page.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();
    const before = await visibleHints(page).count();

    await page.setViewportSize({ width: 1280, height: 300 });

    await expect.poll(() => visibleHints(page).count()).toBeLessThan(before);
  });

  for (const [name, navigate] of [
    ["pushState", 'history.pushState({}, "", "#next")'],
    ["back", "history.back()"],
  ]) {
    test(`a URL change through history navigation (${name}) renumbers the Hints`, async ({ page }) => {
      await page.goto("/long-page.html");
      await page.evaluate(() => history.pushState({}, "", "#start"));
      await page.keyboard.press(",");
      await expect(visibleHints(page).first()).toBeVisible();

      // A single-page app changes its content along with the URL: here everything moves down 25px.
      await page.evaluate(`document.body.style.paddingTop = "25px"; ${navigate}`);

      await expect.poll(() => hintNumberFor(page, page.locator("#r0c0")).catch(() => undefined)).toBe(1);
    });
  }
});
