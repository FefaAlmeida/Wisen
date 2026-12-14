import { expect, test } from "@playwright/test";

test("Zuzu espera aparecer no FAQ antes de voar no celular", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  const title = page.locator("#faq-titulo");
  const intro = page.locator("#faq [data-scroll-reveal]").filter({ has: title });
  const perch = page.locator("#faq-titulo + [aria-hidden=true]");
  const owl = perch.locator(":scope > div");

  await title.evaluate(async (element) => {
    await document.fonts.ready;
    window.scrollBy({
      top: element.getBoundingClientRect().top - (window.innerHeight - 80),
      behavior: "instant",
    });
  });
  await expect(intro).toHaveAttribute("data-reveal-state", "visible");
  await expect(owl).toHaveCSS("animation-name", "none");

  await perch.scrollIntoViewIfNeeded();
  await expect(owl).toHaveCSS("animation-name", /owl-flight$/);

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
  await expect(owl).toHaveCSS("animation-name", "none");
  await perch.scrollIntoViewIfNeeded();
  await expect(owl).toHaveCSS("animation-name", /owl-flight$/);
});
