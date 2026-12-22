import { test as base, chromium, type BrowserContext, type Locator, type Page } from "@playwright/test";
import path from "node:path";

const extensionPath = path.resolve(import.meta.dirname, "../.output/chrome-mv3");

/** Playwright test with the built extension (run `bun run build` first) loaded into Chromium. */
export const test = base.extend<{ context: BrowserContext }>({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
    });
    await use(context);
    await context.close();
  },
  page: async ({ context }, use) => {
    await use(await context.newPage());
  },
});

export { expect } from "@playwright/test";

/** The Hints currently shown on the page and not faded out by typing. */
export function visibleHints(page: Page): Locator {
  return page.locator("[data-keyjump-hints]").locator(".hint:not(.faded):visible");
}

/** The Hint with the given number. */
export function hint(page: Page, number: number): Locator {
  return page.locator("[data-keyjump-hints]").getByText(String(number), { exact: true });
}
