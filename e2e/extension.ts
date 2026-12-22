import { expect, test as base, chromium, type BrowserContext, type Locator, type Page } from "@playwright/test";
import path from "node:path";

// The E2E build (`wxt build --mode e2e`), which exposes test hooks the production build leaves out.
const extensionPath = path.resolve(import.meta.dirname, "../.output/chrome-mv3-e2e");

/** Playwright test with the E2E build of the extension (`bun run test:e2e` builds it) loaded into Chromium. */
export const test = base.extend<{ context: BrowserContext }>({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
    });
    context.on("page", waitForContentScriptOnGoto);
    await use(context);
    await context.close();
  },
  page: async ({ context }, use) => {
    await use(await context.newPage());
  },
});

export { expect };

/**
 * Makes `page.goto` to a web page also wait until keyjump handles keys there: the content script passes
 * keys through until the stored settings have loaded, and the E2E build marks the page when they have.
 */
function waitForContentScriptOnGoto(page: Page): void {
  const goto = page.goto.bind(page);
  page.goto = async (url, options) => {
    const response = await goto(url, options);
    if (/^https?:/.test(page.url())) await page.waitForSelector("html[data-keyjump-ready]", { state: "attached" });
    return response;
  };
}

/** The Hints currently shown on the page and not faded out by typing. */
export function visibleHints(page: Page): Locator {
  return page.locator("[data-keyjump-hints]").locator(".hint:not(.faded):visible");
}

/** The Hint with the given number. */
export function hint(page: Page, number: number): Locator {
  return page.locator("[data-keyjump-hints]").getByText(String(number), { exact: true });
}

/** A Target's position on the page, for Targets Playwright can't locate (e.g. inside closed shadow roots). */
export type Box = { x: number; y: number };

/** The number of the visible Hint drawn over the top-left corner of `target`. */
export async function hintNumberFor(page: Page, target: Locator | Box): Promise<number> {
  const targetBox = "boundingBox" in target ? (await target.boundingBox())! : target;
  const hints = visibleHints(page);
  for (let i = 0; i < (await hints.count()); i++) {
    const box = (await hints.nth(i).boundingBox())!;
    if (Math.abs(box.x - targetBox.x) <= 1 && Math.abs(box.y - targetBox.y) <= 1) {
      return Number(await hints.nth(i).textContent());
    }
  }
  throw new Error("No Hint over the Target's top-left corner");
}

/** Enters Hint mode and Picks the Hint over `target` (typing its number, then Enter if it could still grow). */
export async function pick(page: Page, target: Locator | Box): Promise<void> {
  await page.keyboard.press(",");
  await expect(visibleHints(page).first()).toBeVisible();
  const number = await hintNumberFor(page, target);
  await page.keyboard.type(String(number));
  if (await visibleHints(page).count()) await page.keyboard.press("Enter");
  await expect(visibleHints(page)).toHaveCount(0);
}
