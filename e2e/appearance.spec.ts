import type { BrowserContext, Page } from "@playwright/test";
import { expect, hint, test, visibleHints } from "./extension";

/** Opens the settings page in a new tab of `context`. */
async function openSettings(context: BrowserContext): Promise<Page> {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  const settings = await context.newPage();
  await settings.goto(`chrome-extension://${new URL(worker.url()).host}/options.html`);
  return settings;
}

type Look = { background: string; color: string; fontSize: number; width: number; height: number };

/** Shows Hints on `page` (in Hint mode afterwards) and returns how Hint 1 looks. */
async function hintLook(page: Page): Promise<Look> {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press(",");
  await expect(hint(page, 1)).toBeVisible({ timeout: 500 });
  const box = (await hint(page, 1).boundingBox())!;
  const style = await hint(page, 1).evaluate((el) => {
    const s = getComputedStyle(el);
    return { background: s.backgroundColor, color: s.color, fontSize: parseFloat(s.fontSize) };
  });
  return { ...style, width: box.width, height: box.height };
}

/** Hint 1's look on a fresh few-targets.html tab with the system color scheme emulated as `scheme`. */
async function lookOnFreshTab(context: BrowserContext, scheme: "light" | "dark"): Promise<Look> {
  const page = await context.newPage();
  await page.emulateMedia({ colorScheme: scheme });
  await page.goto("/few-targets.html");
  const look = await hintLook(page);
  await page.close();
  return look;
}

/** Retries `probe` until settings reach the open tab, which happens asynchronously. */
async function untilApplied(probe: () => Promise<void>): Promise<void> {
  await expect(probe).toPass({ timeout: 5000 });
}

test.describe("Appearance settings", () => {
  test("with fresh storage, theme is Auto and Hint size is Medium", async ({ context }) => {
    const settings = await openSettings(context);
    await expect(settings.getByLabel("Theme")).toHaveValue("auto");
    await expect(settings.getByLabel("Hint size")).toHaveValue("medium");
    await expect(settings.getByLabel("Theme").locator("option")).toHaveText(["Auto", "Light", "Dark"]);
    await expect(settings.getByLabel("Hint size").locator("option")).toHaveText(["Small", "Medium", "Large"]);
  });

  test("Auto follows the system scheme; Dark and Light override it", async ({ context }) => {
    const autoLight = await lookOnFreshTab(context, "light");
    const autoDark = await lookOnFreshTab(context, "dark");
    expect(autoDark.background).not.toBe(autoLight.background);
    expect(autoDark.color).not.toBe(autoLight.color);

    const settings = await openSettings(context);
    await settings.getByLabel("Theme").selectOption("Dark");
    await expect.poll(async () => (await lookOnFreshTab(context, "light")).background).toBe(autoDark.background);
    expect((await lookOnFreshTab(context, "light")).color).toBe(autoDark.color);

    await settings.getByLabel("Theme").selectOption("Light");
    await expect.poll(async () => (await lookOnFreshTab(context, "dark")).background).toBe(autoLight.background);
    expect((await lookOnFreshTab(context, "dark")).color).toBe(autoLight.color);
  });

  test("Small, Medium and Large give Hints of increasing size", async ({ context }) => {
    const settings = await openSettings(context);
    /** Selects `size`, then waits until a fresh tab draws Hints differently from `previous`. */
    const lookWithSize = async (size: "Small" | "Medium" | "Large", previous: Look) => {
      await settings.getByLabel("Hint size").selectOption(size);
      let look = previous;
      await expect
        .poll(async () => {
          look = await lookOnFreshTab(context, "light");
          return look.fontSize;
        })
        .not.toBe(previous.fontSize);
      return look;
    };
    const initial = await lookOnFreshTab(context, "light");
    const large = await lookWithSize("Large", initial);
    const small = await lookWithSize("Small", large);
    const medium = await lookWithSize("Medium", small);

    expect(medium).toEqual(initial); // Medium is the default.
    expect(small.fontSize).toBeLessThan(medium.fontSize);
    expect(medium.fontSize).toBeLessThan(large.fontSize);
    expect(small.height).toBeLessThan(medium.height);
    expect(medium.height).toBeLessThan(large.height);
    expect(small.width).toBeLessThan(medium.width);
    expect(medium.width).toBeLessThan(large.width);
  });

  test("changing theme or size applies to an open tab without reloading", async ({ context, page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/few-targets.html");
    const before = await hintLook(page);
    await page.keyboard.press("Escape");

    const settings = await openSettings(context);
    await settings.getByLabel("Theme").selectOption("Dark");
    await untilApplied(async () => {
      expect((await hintLook(page)).background).not.toBe(before.background);
    });

    await settings.getByLabel("Hint size").selectOption("Large");
    await untilApplied(async () => {
      expect((await hintLook(page)).height).toBeGreaterThan(before.height);
    });
    await page.keyboard.press("Escape");
    await expect(visibleHints(page)).toHaveCount(0);
  });
});
