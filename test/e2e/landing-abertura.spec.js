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

test("a mesma Terra gira na abertura e se encaixa na apresentação", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const opening = page.locator("[data-landing-opening]");
  const planet = page.locator("[data-landing-planet]");
  const globe = planet.locator("canvas");
  const getFrame = () => globe.evaluate((canvas) => canvas.toDataURL());

  await expect(opening).toBeVisible();
  await expect(planet).toHaveAttribute("data-earth-centered", "");
  await expect(planet).toHaveAttribute("data-earth-ready", "");
  const initialFrame = await getFrame();
  await expect.poll(getFrame).not.toBe(initialFrame);

  const originalGlobe = await globe.elementHandle();
  await page.getByRole("region", { name: "Sobre nós" }).evaluate((section) => {
    section.scrollIntoView({ block: "center", behavior: "instant" });
  });
  const scrollPosition = await page.evaluate(() => window.scrollY);
  await expect(planet).toHaveAttribute("data-earth-traveling", "");
  await expect(planet).not.toHaveAttribute("data-earth-centered");
  expect(await planet.evaluate((element) => getComputedStyle(element).transform)).not.toBe("none");

  await expect(planet).not.toHaveAttribute("data-earth-traveling");
  await expect(opening).toBeHidden({ timeout: 7000 });
  await expect(planet).not.toHaveAttribute("data-earth-overlay");
  await expect(globe).toBeInViewport();
  expect(await globe.evaluate((canvas, original) => canvas === original, originalGlobe)).toBe(true);
  const landedFrame = await getFrame();
  await expect.poll(getFrame).not.toBe(landedFrame);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollPosition);
});

test("a abertura termina o W primeiro e desenha a logo em 1,32 segundo", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const opening = page.locator("[data-landing-opening]");
  const logo = page.locator("[data-opening-logo]");
  const monogram = logo.locator("svg");
  const left = monogram.locator('[data-logo-stroke="w-left"]');
  const right = monogram.locator('[data-logo-stroke="w-right"]');
  const iTop = monogram.locator('[data-logo-stroke="i-top"]');
  const curve = monogram.locator('[data-logo-stroke="curve"]');
  const dot = monogram.locator('[data-logo-stroke="dot"]');
  await expect(opening).toBeVisible();
  await expect(opening).toHaveAttribute("data-logo-ready", "");
  await expect(monogram.locator("image")).toHaveAttribute(
    "href",
    "/abertura-wisen/logo-wisen.webp",
  );
  const duration = await monogram.evaluate((element) => {
    const timings = element
      .getAnimations({ subtree: true })
      .map(({ effect }) => effect.getTiming());
    return (
      Math.max(...timings.map(({ delay, duration }) => delay + duration)) -
      Math.min(...timings.map(({ delay }) => delay))
    );
  });
  expect(duration).toBeCloseTo(1320);

  const seekLogo = (time) =>
    logo.evaluate((element, time) => {
      for (const animation of element.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = time;
      }
    }, time);
  await seekLogo(2400);
  await expect(left).toHaveCSS("opacity", "0");
  await expect(right).toHaveCSS("opacity", "0");
  await seekLogo(2701);
  await expect(left).toHaveCSS("stroke-dashoffset", "0.5px");
  await expect(right).toHaveCSS("stroke-dashoffset", "0.5px");
  await expect(dot).toHaveCSS("opacity", "0");
  await seekLogo(3000);
  await expect(left).toHaveCSS("stroke-dashoffset", "0px");
  await expect(right).toHaveCSS("stroke-dashoffset", "0px");
  await expect(iTop).toHaveCSS("opacity", "0");
  await expect(curve).toHaveCSS("opacity", "0");
  await expect(dot).toHaveCSS("opacity", "0");
  await seekLogo(3775);
  await expect(dot).toHaveCSS("stroke-dashoffset", "0px");
  await expect(logo).toHaveCSS("opacity", "1");
});

test("a abertura segue com a Terra estática se o mapa falhar", async ({ page }) => {
  await page.route("**/landing-mapa-terra.webp", (route) => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const opening = page.locator("[data-landing-opening]");
  const planet = page.locator("[data-landing-planet]");

  await expect(opening).toBeVisible();
  await expect(planet).toHaveAttribute("data-earth-centered", "");
  await expect(planet).toHaveCSS("background-image", /terra-conexoes\.webp/);
  await expect(opening).toHaveAttribute("data-logo-ready", "");
  await expect(opening).toBeHidden({ timeout: 7000 });
  await expect(page.getByRole("heading", { name: /Entenda o mundo/ })).toBeVisible();
});

test("com movimento reduzido, a Terra continua girando na abertura e na apresentação", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const opening = page.locator("[data-landing-opening]");
  const planet = page.locator("[data-landing-planet]");
  const globe = planet.locator("canvas");
  const getFrame = () => globe.evaluate((canvas) => canvas.toDataURL());

  await expect(opening).toBeVisible();
  await expect(planet).toHaveAttribute("data-earth-centered", "");
  await expect(planet).toHaveCSS("animation-name", "none");
  await expect(planet).toHaveAttribute("data-earth-ready", "");
  const initialFrame = await getFrame();
  await expect.poll(getFrame).not.toBe(initialFrame);
  await expect(planet).toHaveAttribute("data-earth-traveling", "");
  await expect(opening).toBeHidden({ timeout: 7000 });
  await planet.scrollIntoViewIfNeeded();
  const landedFrame = await getFrame();
  await expect.poll(getFrame).not.toBe(landedFrame);
});
