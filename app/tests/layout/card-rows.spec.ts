// @ts-nocheck
import { expect, test } from "@playwright/test";

/**
 * The garage card rows must stay sliders with picture-only cards.
 *
 * Each assertion here exists because it failed once:
 *  - flex-basis was ignored while old grid rules set a width → cards collapsed
 *  - an <img> was pinned to a 70px thumbnail → art floated in the corner
 *  - background-size drifted → art letterboxed instead of filling
 *  - the row stopped scrolling → only the first cards were reachable
 */
const KART_BASIS = { "mobile-390": 132, "tablet-820": 213, "desktop-1920": 260 };

async function ready(page: import("@playwright/test").Page) {
  await page.goto("/?unlock&cb=layout", { waitUntil: "load" });
  // The menu is behind a WebGL boot; wait for the rows to actually exist.
  await page.waitForSelector("#karts .driver", { timeout: 60_000 });
  await page.waitForSelector("#drivers .driver", { timeout: 60_000 });
  await page.waitForFunction(() => {
    const c = document.getElementById("driverCanvas");
    return !!c && c.getBoundingClientRect().width > 0;
  }, { timeout: 60_000 });
}

test.describe("kart card row", () => {
  test("card width follows the clamp at this breakpoint", async ({ page }, info) => {
    await ready(page);
    const expected = KART_BASIS[info.project.name as keyof typeof KART_BASIS];
    const basis = await page.locator("#karts .driver").first().evaluate(
      (el) => getComputedStyle(el).flexBasis,
    );
    expect(parseFloat(basis)).toBeCloseTo(expected, 0);
  });

  test("art fills the card as a cover background", async ({ page }) => {
    await ready(page);
    const card = page.locator("#karts .driver").first();
    const style = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { image: cs.backgroundImage, size: cs.backgroundSize, height: el.getBoundingClientRect().height };
    });
    expect(style.image).toContain("/assets/cards/");
    expect(style.size).toBe("cover");
    expect(style.height).toBe(132);
  });

  test("no <img> inside a kart card", async ({ page }) => {
    await ready(page);
    await expect(page.locator("#karts .driver img")).toHaveCount(0);
  });

  test("the row scrolls horizontally", async ({ page }) => {
    await ready(page);
    const scrollable = await page.locator("#karts").evaluate(
      (el) => el.scrollWidth > el.clientWidth + 8,
    );
    expect(scrollable).toBe(true);
  });
});

test.describe("driver card row", () => {
  test("cards are a slider, not a wrapped grid", async ({ page }) => {
    await ready(page);
    const shape = await page.locator("#drivers").evaluate((el) => {
      const cs = getComputedStyle(el);
      return { display: cs.display, overflowX: cs.overflowX, snap: cs.scrollSnapType,
               scrolls: el.scrollWidth > el.clientWidth + 8 };
    });
    expect(shape.display).toBe("flex");
    expect(shape.overflowX).toBe("auto");
    expect(shape.snap).toContain("mandatory");
    expect(shape.scrolls).toBe(true);
  });
});
