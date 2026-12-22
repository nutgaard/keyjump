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
});
