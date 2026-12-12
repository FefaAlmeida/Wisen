import { expect, test } from "@playwright/test";

test("recarregar no rodapé mostra a abertura sobre a posição restaurada", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");

  const scrollPosition = await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    return window.scrollY;
  });
  expect(scrollPosition).toBeGreaterThan(768);

  await page.reload();
  const opening = page.locator("[data-landing-opening]");
  await expect(opening).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(scrollPosition, 0);
  expect(await opening.boundingBox()).toEqual({ x: 0, y: 0, width: 1366, height: 768 });
  expect(
    await opening.evaluate((element) => {
      element.style.pointerEvents = "auto";
      const coversFooter = element.contains(
        document.elementFromPoint(window.innerWidth / 2, window.innerHeight - 12),
      );
      element.style.removeProperty("pointer-events");
      return coversFooter;
    }),
  ).toBe(true);

  await expect(opening).toBeHidden({ timeout: 7000 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(scrollPosition, 0);
});

test("a Terra gira e traça conexões antes de desenhar a logo oficial", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });

  const opening = page.locator("[data-landing-opening]");
  const planet = opening.locator("[data-opening-planet]");
  const globe = planet.locator("video");
  const logo = opening.locator("[data-opening-logo]");
  const stroke = logo.locator('[data-logo-part="w-left"] path');
  await expect(opening).toBeVisible();
  await expect(globe).toHaveJSProperty("paused", false);
  const getFrame = () =>
    globe.evaluate((video) => {
      const frame = document.createElement("canvas");
      frame.width = frame.height = 64;
      frame.getContext("2d").drawImage(video, 0, 0, 64, 64);
      return frame.toDataURL();
    });
  const initialFrame = await getFrame();
  await expect(stroke).toHaveCSS("opacity", "0");
  await expect.poll(() => globe.evaluate((video) => video.currentTime)).toBeGreaterThan(0.9);
  expect(await getFrame()).not.toBe(initialFrame);

  await expect(opening).toHaveAttribute("data-logo-ready", "");
  const seekOpening = (time) =>
    opening.evaluate((element, time) => {
      for (const animation of element.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time;
      }
    }, time);
  await seekOpening(2700);
  await expect(planet).toHaveCSS("opacity", "0");
  await expect(logo).toHaveCSS("opacity", "1");
  const remainingInk = await stroke.evaluate((path) =>
    Number.parseFloat(getComputedStyle(path).strokeDashoffset),
  );
  expect(remainingInk).toBeGreaterThan(0);
  expect(remainingInk).toBeLessThan(1);
  await expect(stroke).toHaveCSS("stroke-width", "0.85px");
  await expect(logo.locator("image")).toHaveAttribute("href", "/abertura-wisen/logo-wisen.webp");
  await expect(logo.locator("mask rect")).toHaveCount(0);
  await seekOpening(3435);
  await expect(logo.locator('[data-logo-part="w-left"] use')).toHaveCSS("opacity", "1");
  await expect(logo.locator('[data-logo-part="w-right"] use')).toHaveCSS("opacity", "1");
  await expect(logo.locator('[data-logo-part="i-top"] path')).toHaveCSS("opacity", "0");
  await seekOpening(4085);
  await expect(logo.locator('[data-logo-part="i-base"] use')).toHaveCSS("opacity", "1");
  await expect(logo.locator('[data-logo-part="curve"] path')).toHaveCSS("opacity", "0");

  await opening.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) animation.finish();
  });
  await expect(opening).toBeHidden();
});

test("o recarregamento revela a logo se o vídeo da Terra não carrega", async ({ page }) => {
  await page.goto("/");
  const releaseVideo = Promise.withResolvers();
  await page.route(/\/abertura-wisen\/terra-3d\.(?:mp4|webm)$/, async (route) => {
    await releaseVideo.promise;
    await route.continue();
  });

  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    const opening = page.locator("[data-landing-opening]");
    await expect(opening).toBeVisible();
    await expect(opening.locator("[data-opening-planet]")).toBeHidden();
    releaseVideo.resolve();
    await expect(opening).toHaveAttribute("data-logo-ready", "");
    await expect(opening).toBeHidden();
    await expect(page.getByRole("heading", { name: /Entenda o mundo/ })).toBeVisible();
  } finally {
    releaseVideo.resolve();
  }
});

test("com movimento reduzido, a Terra fica estática e a logo ainda é desenhada", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const opening = page.locator("[data-landing-opening]");
  await expect(opening).toBeVisible();
  const globe = opening.locator("video");
  await expect(opening).toHaveAttribute("data-planet-still", "");
  await expect(globe).toBeHidden();

  const logo = opening.locator("[data-opening-logo]");
  const stroke = logo.locator('[data-logo-part="w-left"] path');
  await expect(stroke).toHaveCSS("opacity", "0");
  await expect(stroke).toHaveCSS("opacity", "1");
  await expect(globe).toHaveJSProperty("currentTime", 0);
  await expect(opening).toBeHidden();
});
