import type { Locator, Page } from "@playwright/test";
import { expect, hint, test, visibleHints } from "./extension";

const LOOK_PROPERTIES = [
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-transform",
  "color",
  "background-color",
  "border-radius",
  "padding-left",
  "padding-top",
  "opacity",
  "display",
  "visibility",
] as const;

/** The computed styles that make up a Hint's look. */
function look(hintLocator: Locator): Promise<Record<string, string>> {
  return hintLocator.evaluate((el, properties) => {
    const style = getComputedStyle(el);
    return Object.fromEntries(properties.map((p) => [p, style.getPropertyValue(p)]));
  }, LOOK_PROPERTIES);
}

async function expectHintOnTargetCorner(page: Page, number: number, target: Locator) {
  const hintBox = (await hint(page, number).boundingBox())!;
  const targetBox = (await target.boundingBox())!;
  expect(Math.abs(hintBox.x - targetBox.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(hintBox.y - targetBox.y)).toBeLessThanOrEqual(2);
}

test.describe("Hint look", () => {
  test("page CSS cannot change how Hints look or where they sit", async ({ page }) => {
    await page.goto("/few-targets.html");
    await page.keyboard.press(",");
    const intended = await look(hint(page, 1));
    const intendedBox = (await hint(page, 1).boundingBox())!;
    expect(intended["border-radius"]).not.toBe("0px");

    await page.goto("/aggressive-css.html");
    await page.keyboard.press(",");
    for (const number of [1, 2, 3]) {
      await expect(hint(page, number)).toBeVisible();
      expect(await look(hint(page, number))).toEqual(intended);
      const box = (await hint(page, number).boundingBox())!;
      expect(box.width).toBeCloseTo(intendedBox.width, 0);
      expect(box.height).toBeCloseTo(intendedBox.height, 0);
    }
    await expectHintOnTargetCorner(page, 1, page.locator("#link"));
    await expectHintOnTargetCorner(page, 2, page.locator("#first"));
    await expectHintOnTargetCorner(page, 3, page.locator("#second"));
  });

  test("typing a digit fades non-matching Hints and leaves matching ones unchanged", async ({ page }) => {
    await page.goto("/many-targets.html");
    await page.keyboard.press(",");
    const before = await look(hint(page, 1));
    await page.keyboard.press("1");

    for (const number of [2, 3, 4, 5, 6, 7, 8, 9]) {
      await expect(hint(page, number)).toBeVisible();
      await expect.poll(async () => Number((await look(hint(page, number))).opacity)).toBeLessThan(0.5);
    }
    for (const number of [1, 10, 11, 12, 13, 14, 15]) {
      expect(await look(hint(page, number))).toEqual(before);
    }
  });

  test("each Hint sits on its Target's top-left corner, also at the viewport's left edge", async ({ page }) => {
    await page.goto("/edge-targets.html");
    await page.keyboard.press(",");

    // Numbered in reading order: #middle (top 120px) comes before #left-edge (top 200px).
    await expectHintOnTargetCorner(page, 1, page.locator("#corner"));
    await expectHintOnTargetCorner(page, 2, page.locator("#middle"));
    await expectHintOnTargetCorner(page, 3, page.locator("#left-edge"));
    expect((await hint(page, 1).boundingBox())!.x).toBeGreaterThanOrEqual(0);
    expect((await hint(page, 3).boundingBox())!.x).toBeGreaterThanOrEqual(0);
  });

  test("a Target partly above or left of the viewport gets its Hint inside the viewport", async ({ page }) => {
    await page.goto("/partly-offscreen.html");
    await page.keyboard.press(",");

    // Reading order: #partly-above (top -20px) is 1, #partly-left (top 200px) is 2.
    await expect(visibleHints(page)).toHaveCount(2);
    const above = (await hint(page, 1).boundingBox())!;
    const left = (await hint(page, 2).boundingBox())!;
    expect(above).toMatchObject({ x: 200, y: 0 });
    expect(left).toMatchObject({ x: 0, y: 200 });
  });

  test("Hints follow the system light or dark color scheme", async ({ page }) => {
    const lookIn = async (colorScheme: "light" | "dark") => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/few-targets.html");
      await page.keyboard.press(",");
      await expect(hint(page, 1)).toBeVisible();
      return look(hint(page, 1));
    };
    const light = await lookIn("light");
    const dark = await lookIn("dark");

    expect(dark["background-color"]).not.toBe(light["background-color"]);
    expect(dark.color).not.toBe(light.color);
  });

  test("a picked Target is briefly highlighted, then the overlay goes away", async ({ page }) => {
    await page.goto("/few-targets.html");
    await page.keyboard.press(",");
    await page.keyboard.press("2");

    const highlight = page.locator("[data-keyjump-hints]").locator(".highlight");
    await expect(highlight).toBeVisible();
    const highlightBox = (await highlight.boundingBox())!;
    const targetBox = (await page.locator("#first").boundingBox())!;
    expect(Math.abs(highlightBox.x - targetBox.x)).toBeLessThanOrEqual(3);
    expect(Math.abs(highlightBox.y - targetBox.y)).toBeLessThanOrEqual(3);
    expect(Math.abs(highlightBox.width - targetBox.width)).toBeLessThanOrEqual(6);
    expect(Math.abs(highlightBox.height - targetBox.height)).toBeLessThanOrEqual(6);
    await expect(page.locator("#log")).toHaveText("first");

    await expect(page.locator("[data-keyjump-hints]")).toHaveCount(0);
  });
});
