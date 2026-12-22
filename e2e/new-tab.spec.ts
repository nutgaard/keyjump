import type { BrowserContext, Worker } from "@playwright/test";
import type { WxtBrowser } from "wxt/browser";
import { expect, test, visibleHints } from "./extension";

// The service worker's extension API, as seen from `worker.evaluate`.
declare const chrome: WxtBrowser;

async function serviceWorker(context: BrowserContext): Promise<Worker> {
  return context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
}

/**
 * Every tab in the window, in tab-strip order. Without the `tabs` permission the worker can't
 * read tab URLs, so tabs are told apart by id.
 */
async function tabs(context: BrowserContext): Promise<{ id: number; index: number; active: boolean }[]> {
  const worker = await serviceWorker(context);
  return worker.evaluate(async () => {
    const all = await chrome.tabs.query({ currentWindow: true });
    return all.map((t) => ({ id: t.id!, index: t.index, active: t.active }));
  });
}

test.describe("New-tab activation key", () => {
  test("`.` then a link's number opens it in an active new tab right after the current tab", async ({
    context,
    page,
  }) => {
    await page.goto("/few-targets.html");
    // A tab to the right of the current one, so "right after the current tab" differs from "at the end".
    const neighbour = await context.newPage();
    await neighbour.goto("/many-targets.html");
    await page.bringToFront();
    const before = await tabs(context);
    const current = before.find((t) => t.active)!;
    const neighbourTab = before.find((t) => t.index === current.index + 1)!;

    const newPagePromise = context.waitForEvent("page");
    await page.keyboard.press(".");
    await page.keyboard.press("1");
    const newPage = await newPagePromise;

    await expect(newPage).toHaveURL(/\/landing\.html$/);
    await expect(page).toHaveURL(/\/few-targets\.html$/);
    await expect(visibleHints(page)).toHaveCount(0);
    await expect.poll(async () => (await tabs(context)).length).toBe(before.length + 1);
    const after = await tabs(context);
    const opened = after.find((t) => !before.some((b) => b.id === t.id))!;
    expect(opened).toMatchObject({ index: current.index + 1, active: true });
    expect(after.find((t) => t.id === neighbourTab.id)!.index).toBe(current.index + 2);
  });

  test("`.` then a button's number clicks the button in the current tab", async ({ context, page }) => {
    await page.goto("/few-targets.html");
    const pagesBefore = context.pages().length;
    await page.keyboard.press(".");
    await page.keyboard.press("3");

    await expect(page.locator("#log")).toHaveText("second");
    await expect(visibleHints(page)).toHaveCount(0);
    expect(context.pages()).toHaveLength(pagesBefore);
  });

  test("`,` then `.` switches to the new-tab variant: a link opens in a new tab", async ({ context, page }) => {
    await page.goto("/few-targets.html");
    await page.keyboard.press(",");
    await page.keyboard.press(".");
    await expect(visibleHints(page)).toHaveCount(3);

    const newPagePromise = context.waitForEvent("page");
    await page.keyboard.press("1");
    await expect(await newPagePromise).toHaveURL(/\/landing\.html$/);
    await expect(page).toHaveURL(/\/few-targets\.html$/);
  });

  test("`.` then `,` switches to the normal variant: a link is followed in the current tab", async ({
    context,
    page,
  }) => {
    await page.goto("/few-targets.html");
    const pagesBefore = context.pages().length;
    await page.keyboard.press(".");
    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(3);

    await page.keyboard.press("1");
    await expect(page).toHaveURL(/\/landing\.html$/);
    expect(context.pages()).toHaveLength(pagesBefore);
  });

  test("`.` `.` enters then leaves Hint mode", async ({ page }) => {
    await page.goto("/few-targets.html");
    await page.keyboard.press(".");
    await expect(visibleHints(page)).toHaveCount(3);

    await page.keyboard.press(".");
    await expect(visibleHints(page)).toHaveCount(0);

    // Hint mode is really over: digits no longer Pick anything.
    await page.keyboard.press("3");
    await expect(page.locator("#log")).toHaveText("");
  });
});
