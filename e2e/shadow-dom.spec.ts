import type { Page } from "@playwright/test";
import { expect, pick, test, visibleHints, type Box } from "./extension";

/** The box of the element with `id` inside one of the fixture's closed shadow roots. */
function closedBox(page: Page, root: "closed" | "nested", id: string): Promise<Box> {
  return page.evaluate(
    ([root, id]) => {
      const { x, y } = (window as any).closedRoots[root].getElementById(id).getBoundingClientRect();
      return { x, y };
    },
    [root, id] as const,
  );
}

test.describe("Targets in shadow DOM", () => {
  test("a link and a button in an open shadow root get Hints, and picking them works", async ({ page }) => {
    await page.goto("/shadow-dom.html");

    await pick(page, page.locator("#open-button"));
    await expect(page.locator("#log")).toHaveText("open button");

    await pick(page, page.locator("#open-link"));
    await expect(page).toHaveURL(/landing\.html$/);
  });

  test("a link and a button in a closed shadow root get Hints, and picking them works", async ({ page }) => {
    await page.goto("/shadow-dom.html");

    await pick(page, await closedBox(page, "closed", "closed-button"));
    await expect(page.locator("#log")).toHaveText("closed button");

    await pick(page, await closedBox(page, "closed", "closed-link"));
    await expect(page).toHaveURL(/landing\.html$/);
  });

  test("a Target in a shadow root nested inside another shadow root gets a Hint", async ({ page }) => {
    await page.goto("/shadow-dom.html");

    await pick(page, await closedBox(page, "nested", "nested-button"));
    await expect(page.locator("#log")).toHaveText("nested button");
  });
});

test.describe("SVG", () => {
  test("an SVG link gets a Hint, and picking it follows the link", async ({ page }) => {
    await page.goto("/shadow-dom.html");

    await pick(page, page.locator("#svg-link"));
    await expect(page).toHaveURL(/landing\.html$/);
  });
});

test.describe("Iframes", () => {
  test("an iframe's contents get no Hints, and the page's own Targets still work", async ({ page }) => {
    await page.goto("/iframe.html");
    await expect(page.frameLocator("#frame").locator("#first")).toBeVisible();

    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(1);
    await page.keyboard.press("Escape");

    await pick(page, page.locator("#page-button"));
    await expect(page.locator("#log")).toHaveText("page button");
  });
});
