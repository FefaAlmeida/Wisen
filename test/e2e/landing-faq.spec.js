import { expect, test } from "@playwright/test";

test("Zuzu voa continuamente no FAQ no celular", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  const perch = page.locator("#faq-titulo + [aria-hidden=true]");
  const owl = perch.locator(":scope > div");

  await expect(owl).toHaveCSS("animation-name", /owl-flight-cycle$/);

  await perch.scrollIntoViewIfNeeded();
  await expect(owl).toHaveCSS("animation-name", /owl-flight-cycle$/);
  await expect(owl).toHaveCSS("animation-iteration-count", "infinite");

  const { x, y } = await owl.evaluate((element) => {
    const [flight] = element.getAnimations();
    flight.pause();
    flight.currentTime = 1100;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { x: matrix.m41, y: matrix.m42 };
  });
  expect(x).toBeGreaterThan(10);
  expect(y).toBeLessThan(-5);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(owl).toHaveCSS("animation-name", /owl-flight-cycle$/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(owl).toHaveCSS("animation-name", "none");
});
