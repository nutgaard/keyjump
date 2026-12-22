import { expect, hint, test, visibleHints } from "./extension";

test.describe("Hint mode", () => {
  test("`,` shows a numbered Hint on each link and button", async ({ page }) => {
    await page.goto("/few-targets.html");
    await page.keyboard.press(",");

    await expect(visibleHints(page)).toHaveText(["1", "2", "3"]);
    const targets = [page.locator("#link"), page.locator("#first"), page.locator("#second")];
    for (const [i, target] of targets.entries()) {
      const hintBox = (await hint(page, i + 1).boundingBox())!;
      const targetBox = (await target.boundingBox())!;
      expect(Math.abs(hintBox.x - targetBox.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(hintBox.y - targetBox.y)).toBeLessThanOrEqual(1);
    }
  });

  test("with fewer than 10 Hints, a digit Picks immediately and the click handler runs", async ({ page }) => {
    await page.goto("/few-targets.html");
    await page.keyboard.press(",");
    await page.keyboard.press("3");

    await expect(page.locator("#log")).toHaveText("second");
    await expect(visibleHints(page)).toHaveCount(0);
  });

  test("with fewer than 10 Hints, picking a link navigates", async ({ page }) => {
    await page.goto("/few-targets.html");
    await page.keyboard.press(",");
    await page.keyboard.press("1");

    await expect(page).toHaveURL(/\/landing\.html$/);
  });

  test("with 10+ Hints, `1` does not Pick and Enter then Picks Hint 1", async ({ page }) => {
    await page.goto("/many-targets.html");
    await page.keyboard.press(",");
    await page.keyboard.press("1");

    await expect(visibleHints(page)).toHaveText(["1", "10", "11", "12", "13", "14", "15"]);
    await expect(page.locator("#log")).toHaveText("");

    await page.keyboard.press("Enter");
    await expect(page.locator("#log")).toHaveText("Button 1");
    await expect(visibleHints(page)).toHaveCount(0);
  });

  test("with 10+ Hints, typing `1` then `2` Picks Hint 12", async ({ page }) => {
    await page.goto("/many-targets.html");
    await page.keyboard.press(",");
    await page.keyboard.press("1");
    await page.keyboard.press("2");

    await expect(page.locator("#log")).toHaveText("Button 12");
    await expect(visibleHints(page)).toHaveCount(0);
  });

  test("Escape leaves Hint mode and all Hints disappear", async ({ page }) => {
    await page.goto("/many-targets.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(15);

    await page.keyboard.press("Escape");
    await expect(visibleHints(page)).toHaveCount(0);

    // Hint mode is really over: digits no longer Pick anything.
    await page.keyboard.press("5");
    await expect(page.locator("#log")).toHaveText("");
  });

  test("pressing `,` again leaves Hint mode", async ({ page }) => {
    await page.goto("/many-targets.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(15);

    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(0);
    await page.keyboard.press("5");
    await expect(page.locator("#log")).toHaveText("");
  });

  test("the first Escape clears the typed number, the second leaves Hint mode", async ({ page }) => {
    await page.goto("/many-targets.html");
    await page.keyboard.press(",");
    await page.keyboard.press("1");
    await expect(visibleHints(page)).toHaveCount(7);

    await page.keyboard.press("Escape");
    await expect(visibleHints(page)).toHaveCount(15);

    await page.keyboard.press("Escape");
    await expect(visibleHints(page)).toHaveCount(0);
    await expect(page.locator("#log")).toHaveText("");
  });

  test("holding `,` down does not flicker Hint mode", async ({ page }) => {
    await page.goto("/many-targets.html");
    await page.keyboard.down(",");
    for (let i = 0; i < 5; i++) await page.keyboard.down(","); // auto-repeat
    await page.keyboard.up(",");
    await expect(visibleHints(page)).toHaveCount(15);

    // Still the same Hint mode: one more `,` leaves it.
    await page.keyboard.press(",");
    await expect(visibleHints(page)).toHaveCount(0);
  });

  for (const field of ["#text", "#textarea", "#editable"]) {
    test(`typing \`,\` into ${field} inserts a comma and shows no Hints`, async ({ page }) => {
      await page.goto("/typing.html");
      await page.locator(field).focus();
      await page.keyboard.press(",");

      if (field === "#editable") await expect(page.locator(field)).toHaveText(",");
      else await expect(page.locator(field)).toHaveValue(",");
      await expect(visibleHints(page)).toHaveCount(0);
    });
  }

  test("a page-level keydown listener does not see keys handled during Hint mode", async ({ page }) => {
    await page.goto("/typing.html");
    await page.keyboard.press(",");
    await expect(visibleHints(page).first()).toBeVisible();
    await page.keyboard.press("1");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(visibleHints(page)).toHaveCount(0);

    // Back outside Hint mode, the page sees keys again.
    await page.keyboard.press("a");
    await expect(page.locator("#keys")).toHaveText("a");
  });
});

test("the extension loads with its fixed ID", async ({ page }) => {
  await page.goto("chrome-extension://daenhelkeagndnipkijfnajfimpdmmai/manifest.json");
  expect(JSON.parse((await page.locator("body").textContent())!).name).toBe("keyjump");
});
