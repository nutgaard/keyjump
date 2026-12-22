import type { BrowserContext, Page } from "@playwright/test";
import { expect, openSettings, serviceWorker, tabs, test, untilApplied, visibleHints } from "./extension";

/** What is stored in `chrome.storage.sync`, read by the service worker. */
async function storedSettings(context: BrowserContext): Promise<Record<string, unknown> | undefined> {
  const worker = await serviceWorker(context);
  return worker.evaluate(async () => (await chrome.storage.sync.get("settings")).settings as Record<string, unknown> | undefined);
}

/** Presses `.` then `1` (the link on few-targets.html) and returns whether the opened tab is the active one. */
async function openLinkInNewTab(context: BrowserContext, page: Page): Promise<boolean> {
  const before = await tabs(context);
  const newPagePromise = context.waitForEvent("page");
  await page.keyboard.press(".");
  await page.keyboard.press("1");
  await expect(await newPagePromise).toHaveURL(/\/landing\.html$/);
  await expect.poll(async () => (await tabs(context)).length).toBe(before.length + 1);
  const opened = (await tabs(context)).find((tab) => !before.some(({ id }) => id === tab.id));
  return opened!.active;
}

/** Records `combo` (Playwright key syntax) as the key named `label` on the settings page. */
async function recordKey(settings: Page, label: string, combo: string): Promise<void> {
  await settings.getByRole("button", { name: label, exact: true }).click();
  await settings.keyboard.press(combo);
}

test.describe("Settings", () => {
  test("with fresh storage, the defaults apply", async ({ context, page }) => {
    const settings = await openSettings(context);
    await expect(settings.getByRole("button", { name: "Activation key", exact: true })).toHaveText(",");
    await expect(settings.getByRole("button", { name: "New-tab activation key" })).toHaveText(".");
    await expect(settings.getByLabel("Pick automatically")).toBeChecked();
    await expect(settings.getByLabel("Make new tabs active")).toBeChecked();
    await expect(settings.getByLabel("Ignore Activation keys while typing")).toBeChecked();

    // `,` and auto-pick: one digit Picks with fewer than 10 Hints.
    await page.goto("/few-targets.html");
    await page.bringToFront();
    await page.keyboard.press(",");
    await page.keyboard.press("3");
    await expect(page.locator("#log")).toHaveText("second");

    // Ignore while typing: `,` in a text field is typed, not an activation.
    await page.goto("/typing.html");
    await page.locator("#text").focus();
    await page.keyboard.press(",");
    await expect(page.locator("#text")).toHaveValue(",");
    await expect(visibleHints(page)).toHaveCount(0);

    // `.` opens a link in a new tab that becomes active.
    await page.goto("/few-targets.html");
    expect(await openLinkInNewTab(context, page)).toBe(true);
  });

  test("recording `;` as the Activation key applies to an open tab without reloading", async ({ context, page }) => {
    await page.goto("/few-targets.html");
    const settings = await openSettings(context);

    await recordKey(settings, "Activation key", ";");
    await expect(settings.getByRole("button", { name: "Activation key", exact: true })).toHaveText(";");

    await untilApplied(async () => {
      await page.keyboard.press(";");
      await expect(visibleHints(page)).toHaveCount(3, { timeout: 500 });
    });
    await page.keyboard.press("Escape");
    await expect(visibleHints(page)).toHaveCount(0);

    await page.keyboard.press(",");
    await page.keyboard.press("3");
    await expect(visibleHints(page)).toHaveCount(0);
    await expect(page.locator("#log")).toHaveText("");
  });

  for (const { combo, shown } of [
    { combo: "Alt+j", shown: /^(Alt|Option) \+ J$/ },
    { combo: "Control+j", shown: /^(Ctrl|Control) \+ J$/ },
    { combo: "Meta+j", shown: /^(Command|Windows|Super) \+ J$/ },
  ]) {
    test(`recording ${combo} activates on ${combo} only, not plain j`, async ({ context, page }) => {
      await page.goto("/few-targets.html");
      const settings = await openSettings(context);

      await recordKey(settings, "Activation key", combo);
      await expect(settings.getByRole("button", { name: "Activation key", exact: true })).toHaveText(shown);
      await expect.poll(async () => (await storedSettings(context))?.activationKey).toMatchObject({ key: "j" });

      await page.bringToFront();
      await untilApplied(async () => {
        await page.keyboard.press(combo);
        await expect(visibleHints(page)).toHaveCount(3, { timeout: 500 });
      });
      await page.keyboard.press("Escape");

      await page.keyboard.press("j");
      await page.keyboard.press("3");
      await expect(visibleHints(page)).toHaveCount(0);
      await expect(page.locator("#log")).toHaveText("");

      // The default `,` no longer activates either.
      await page.keyboard.press(",");
      await expect(visibleHints(page)).toHaveCount(0);
    });
  }

  test("Tab is not recordable and leaves the key unchanged", async ({ context }) => {
    const settings = await openSettings(context);
    await recordKey(settings, "Activation key", "Tab");
    await settings.keyboard.press("Escape");
    await expect(settings.getByRole("button", { name: "Activation key", exact: true })).toHaveText(",");
    await expect.poll(async () => (await storedSettings(context))?.activationKey ?? { key: "," }).toEqual({ key: "," });
  });

  test("with automatic picking off, a digit with fewer than 10 Hints does not Pick, and Enter does", async ({
    context,
    page,
  }) => {
    await page.goto("/few-targets.html");
    const settings = await openSettings(context);
    await settings.getByLabel("Pick automatically").uncheck();

    await untilApplied(async () => {
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await page.keyboard.press(",");
      await page.keyboard.press("2");
      await expect(visibleHints(page)).toHaveText(["2"], { timeout: 500 });
    });
    await page.keyboard.press("Escape");
    await page.keyboard.press("3");
    await expect(visibleHints(page)).toHaveText(["3"]);
    await expect(page.locator("#log")).not.toHaveText("second");

    await page.keyboard.press("Enter");
    await expect(page.locator("#log")).toHaveText("second");
    await expect(visibleHints(page)).toHaveCount(0);
  });

  test("with \"make new tabs active\" off, the New-tab activation key opens links in the background", async ({
    context,
    page,
  }) => {
    await page.goto("/few-targets.html");
    const settings = await openSettings(context);
    await settings.getByLabel("Make new tabs active").uncheck();
    await expect.poll(async () => (await storedSettings(context))?.newTabActive).toBe(false);

    await page.bringToFront();
    expect(await openLinkInNewTab(context, page)).toBe(false);
  });

  test("with \"ignore while typing\" off, `,` inside a text field enters Hint mode", async ({ context, page }) => {
    await page.goto("/typing.html");
    const settings = await openSettings(context);
    await settings.getByLabel("Ignore Activation keys while typing").uncheck();

    await page.bringToFront();
    await page.locator("#text").focus();
    await untilApplied(async () => {
      await page.keyboard.press(",");
      await expect(visibleHints(page).first()).toBeVisible({ timeout: 500 });
    });
  });

  test("settings changed on the page are stored in sync storage as one versioned object", async ({ context }) => {
    const settings = await openSettings(context);
    await settings.getByLabel("Pick automatically").uncheck();
    await expect
      .poll(() => storedSettings(context))
      .toMatchObject({ version: expect.any(Number), autoPick: false, activationKey: { key: "," } });
  });

  test("settings stored by an older version are read, with defaults for missing values", async ({ context, page }) => {
    const worker = await serviceWorker(context);
    await worker.evaluate(() => chrome.storage.sync.set({ settings: { version: 0, activationKey: { key: ";" } } }));

    const settings = await openSettings(context);
    await expect(settings.getByRole("button", { name: "Activation key", exact: true })).toHaveText(";");
    await expect(settings.getByRole("button", { name: "New-tab activation key" })).toHaveText(".");
    await expect(settings.getByLabel("Pick automatically")).toBeChecked();

    await page.goto("/few-targets.html");
    await page.bringToFront();
    await untilApplied(async () => {
      await page.keyboard.press(";");
      await expect(visibleHints(page)).toHaveCount(3, { timeout: 500 });
    });
  });
});
