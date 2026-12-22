import type { BrowserContext, Page, Worker } from "@playwright/test";
import type { WxtBrowser } from "wxt/browser";
import { expect, test, visibleHints } from "./extension";

// The service worker's extension API, as seen from `worker.evaluate`.
declare const chrome: WxtBrowser;

async function serviceWorker(context: BrowserContext): Promise<Worker> {
  return context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
}

async function openSettings(context: BrowserContext): Promise<Page> {
  const extensionId = new URL((await serviceWorker(context)).url()).host;
  const settings = await context.newPage();
  await settings.goto(`chrome-extension://${extensionId}/options.html`);
  return settings;
}

/** The id of the tab showing `page`. */
async function tabId(context: BrowserContext, page: Page): Promise<number> {
  const worker = await serviceWorker(context);
  return worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0]!.id!, page.url());
}

/**
 * Clicks the toolbar icon on `page`'s tab. Playwright can't click the icon, so this calls the service
 * worker's click handler with the tab, as Chrome would.
 */
async function clickToolbarIcon(context: BrowserContext, page: Page): Promise<void> {
  const worker = await serviceWorker(context);
  const id = await tabId(context, page);
  await worker.evaluate(async (id) => {
    const handler = (globalThis as unknown as { keyjumpToolbarClick: (tab: unknown) => Promise<void> })
      .keyjumpToolbarClick;
    await handler(await chrome.tabs.get(id));
  }, id);
}

/** The toolbar badge text of the active tab, which is what the user sees. */
async function activeTabBadge(context: BrowserContext): Promise<string> {
  const worker = await serviceWorker(context);
  return worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return chrome.action.getBadgeText({ tabId: tab!.id! });
  });
}

/** `,` passes through to the page: no Hints, and the page's own `,` handler runs. */
async function expectExcluded(page: Page): Promise<void> {
  await expect(async () => {
    const before = (await page.locator("#own-shortcut").textContent()) ?? "";
    await page.keyboard.press(",");
    await expect(page.locator("#own-shortcut")).toHaveText(`${before},`, { timeout: 500 });
    await expect(visibleHints(page)).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 5000 });
}

/** `,` shows Hints and the page never sees it. Leaves Hint mode again. */
async function expectHintMode(page: Page): Promise<void> {
  await expect(async () => {
    const before = (await page.locator("#own-shortcut").textContent()) ?? "";
    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(2, { timeout: 500 });
    await expect(page.locator("#own-shortcut")).toHaveText(before);
    await page.keyboard.press("Escape");
    await expect(visibleHints(page)).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 5000 });
}

/** The hostnames listed under Excluded sites on the settings page. */
function listedSites(settings: Page) {
  return settings.getByRole("list", { name: "Excluded sites" }).getByRole("listitem").locator(".site");
}

/** `page`'s fixture URL, on the given host instead of localhost. */
function onHost(baseURL: string | undefined, host: string, path: string): string {
  const url = new URL(path, baseURL);
  url.hostname = host;
  return url.href;
}

test.describe("Excluded sites", () => {
  test("clicking the toolbar icon excludes the tab's site, and clicking again includes it", async ({
    context,
    page,
  }) => {
    await page.goto("/own-comma.html");
    await page.bringToFront();
    await expectHintMode(page);

    await clickToolbarIcon(context, page);
    await expectExcluded(page);

    await clickToolbarIcon(context, page);
    await expectHintMode(page);
  });

  test("the toolbar badge shows whether the active tab's site is excluded, across tab switches and navigation", async ({
    context,
    page,
    baseURL,
  }) => {
    await page.goto("/own-comma.html");
    const other = await context.newPage();
    await other.goto(onHost(baseURL, "127.0.0.1", "/own-comma.html"));

    await page.bringToFront();
    await expect.poll(() => activeTabBadge(context)).toBe("");
    await clickToolbarIcon(context, page);
    await expect.poll(() => activeTabBadge(context)).toBe("OFF");

    await other.bringToFront();
    await expect.poll(() => activeTabBadge(context)).toBe("");

    await page.bringToFront();
    await expect.poll(() => activeTabBadge(context)).toBe("OFF");

    // Navigating to a site that is not excluded clears the badge.
    await page.goto(onHost(baseURL, "127.0.0.1", "/own-comma.html"));
    await expect.poll(() => activeTabBadge(context)).toBe("");
  });

  test("adding a site on the settings page excludes open tabs of it and its subdomains; removing it restores Hint mode", async ({
    context,
    page,
    baseURL,
  }) => {
    await page.goto("/own-comma.html");
    const subdomain = await context.newPage();
    await subdomain.goto(onHost(baseURL, "docs.localhost", "/own-comma.html"));
    const unrelated = await context.newPage();
    await unrelated.goto(onHost(baseURL, "127.0.0.1", "/own-comma.html"));

    const settings = await openSettings(context);
    await expect(settings.getByText("No Excluded sites")).toBeVisible();
    // Typed as a URL, stored as the bare hostname.
    await settings.getByLabel("Add an Excluded site").fill(`http://LocalHost:${new URL(baseURL!).port}/own-comma.html`);
    await settings.getByRole("button", { name: "Add", exact: true }).click();
    await expect(listedSites(settings)).toHaveText(["localhost"]);
    await expect(settings.getByLabel("Add an Excluded site")).toHaveValue("");

    await expectExcluded(page);
    await expectExcluded(subdomain);
    await expectHintMode(unrelated);

    await settings.getByRole("button", { name: "Remove localhost" }).click();
    await expect(settings.getByText("No Excluded sites")).toBeVisible();
    await expectHintMode(page);
    await expectHintMode(subdomain);
  });

  test("the settings page rejects input that is not a hostname", async ({ context }) => {
    const settings = await openSettings(context);
    await settings.getByLabel("Add an Excluded site").fill("not a host");
    await settings.getByLabel("Add an Excluded site").press("Enter");
    await expect(settings.getByText("“not a host” is not a hostname.")).toBeVisible();
    await expect(settings.getByText("No Excluded sites")).toBeVisible();
  });

  test("a site excluded by the toolbar icon is listed on the settings page", async ({ context, page }) => {
    await page.goto("/own-comma.html");
    await clickToolbarIcon(context, page);
    const settings = await openSettings(context);
    await expect(listedSites(settings)).toHaveText(["localhost"]);
  });
});
