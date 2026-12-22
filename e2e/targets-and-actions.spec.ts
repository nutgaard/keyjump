import { expect, hintNumberFor, pick, test, visibleHints } from "./extension";

const TARGETS = [
  "#link",
  "#text",
  "#checkbox",
  "#range",
  "#textarea",
  "#select",
  "#button",
  "#editable",
  "#mousedown-widget",
  "#pointerdown-widget",
  "#sequence-widget",
];

const NOT_TARGETS = [
  "#no-href",
  "#disabled-text",
  "#disabled-textarea",
  "#disabled-select",
  "#disabled-button",
  "#not-editable",
];

test.describe("Targets", () => {
  test("every Target kind gets a Hint, and disabled controls and links without href do not", async ({ page }) => {
    await page.goto("/all-targets.html");
    await page.keyboard.press(",");

    await expect(visibleHints(page)).toHaveCount(TARGETS.length);
    const numbers = new Set<number>();
    for (const selector of TARGETS) numbers.add(await hintNumberFor(page, page.locator(selector)));
    expect(numbers.size).toBe(TARGETS.length);
    for (const selector of NOT_TARGETS) {
      await expect(hintNumberFor(page, page.locator(selector))).rejects.toThrow();
    }
  });
});

test.describe("Actions", () => {
  test("picking a text input focuses it, and typing afterwards enters text into it", async ({ page }) => {
    await page.goto("/all-targets.html");
    await pick(page, page.locator("#text"));

    await expect(page.locator("#text")).toBeFocused();
    await page.keyboard.type("hello");
    await expect(page.locator("#text")).toHaveValue("hello");
  });

  for (const selector of ["#select", "#range"]) {
    test(`picking ${selector.slice(1)} focuses it`, async ({ page }) => {
      await page.goto("/all-targets.html");
      await pick(page, page.locator(selector));

      await expect(page.locator(selector)).toBeFocused();
    });
  }

  test("picking a widget that only listens on mousedown activates it", async ({ page }) => {
    await page.goto("/all-targets.html");
    await pick(page, page.locator("#mousedown-widget"));

    await expect(page.locator("#log")).toHaveText("mousedown widget activated");
  });

  test("picking a widget that only listens on pointerdown activates it", async ({ page }) => {
    await page.goto("/all-targets.html");
    await pick(page, page.locator("#pointerdown-widget"));

    await expect(page.locator("#log")).toHaveText("pointerdown widget activated");
  });

  test("picking a checkbox toggles it", async ({ page }) => {
    await page.goto("/all-targets.html");
    await pick(page, page.locator("#checkbox"));

    await expect(page.locator("#checkbox")).toBeChecked();
  });

  test("the click sequence reaches the Target in order, inside its box", async ({ page }) => {
    await page.goto("/all-targets.html");
    const target = page.locator("#sequence-widget");
    const box = (await target.boundingBox())!;
    await pick(page, target);

    const events: { type: string; x: number; y: number }[] = await page.evaluate(() => (window as any).sequenceEvents);
    expect(events.map((e) => e.type)).toEqual(["pointerdown", "mousedown", "pointerup", "mouseup", "click"]);
    for (const { x, y } of events) {
      expect(x).toBeGreaterThan(box.x);
      expect(x).toBeLessThan(box.x + box.width);
      expect(y).toBeGreaterThan(box.y);
      expect(y).toBeLessThan(box.y + box.height);
    }
  });
});
