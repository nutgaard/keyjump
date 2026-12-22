import { expect, hintNumberFor, pick, test, visibleHints } from "./extension";

test.describe("Targets clickable only through JavaScript", () => {
  const cases = [
    { selector: "#role-button", activated: "role-button activated" },
    { selector: "#tabindex-zero", activated: "tabindex-zero activated" },
    { selector: "#onclick", activated: "onclick activated" },
    { selector: "#pointer", activated: "pointer activated" },
  ];

  for (const { selector, activated } of cases) {
    test(`${selector.slice(1)} gets a Hint and picking it runs its handler`, async ({ page }) => {
      await page.goto("/js-targets.html");
      await pick(page, page.locator(selector));

      await expect(page.locator("#log")).toHaveText(activated);
    });
  }

  test("a button containing a cursor: pointer icon gets exactly one Hint", async ({ page }) => {
    await page.goto("/js-targets.html");
    await page.keyboard.press(",");

    await expect(visibleHints(page)).toHaveCount(5);
    await hintNumberFor(page, page.locator("#icon-button"));
    await expect(hintNumberFor(page, page.locator("#icon"))).rejects.toThrow();
  });

  for (const selector of ["#plain", "#tabindex-negative"]) {
    test(`${selector.slice(1)} gets no Hint`, async ({ page }) => {
      await page.goto("/js-targets.html");
      await page.keyboard.press(",");

      await expect(visibleHints(page).first()).toBeVisible();
      await expect(hintNumberFor(page, page.locator(selector))).rejects.toThrow();
    });
  }

  test("a link and a button inside a cursor: pointer card each get a Hint", async ({ page }) => {
    await page.goto("/nested-targets.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();

    await hintNumberFor(page, page.locator("#card"));
    await hintNumberFor(page, page.locator("#card-link"));
    await hintNumberFor(page, page.locator("#card-button"));
    await expect(hintNumberFor(page, page.locator("#card-text"))).rejects.toThrow();
  });

  test("a button inside an invisible Target (display: contents) gets a Hint", async ({ page }) => {
    await page.goto("/nested-targets.html");
    await pick(page, page.locator("#contents-button"));

    await expect(page.locator("#log")).toHaveText("contents-button activated");
  });

  test("an element that only inherits cursor: pointer is not a Target", async ({ page }) => {
    await page.goto("/nested-targets.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();

    await expect(hintNumberFor(page, page.locator("#inherits-pointer"))).rejects.toThrow();
    // The card, its link and button, and the button in the display: contents wrapper.
    await expect(visibleHints(page)).toHaveCount(4);
  });
});
