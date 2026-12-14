import { expect, test } from "@playwright/test";

async function rolarAteCena(percurso, posicao) {
  await percurso.evaluate((elemento, ponto) => {
    const palco = elemento.lastElementChild;
    const distancia = elemento.offsetHeight - palco.offsetHeight;
    const progresso = (ponto + 0.5) / Number(elemento.style.getPropertyValue("--cenas"));
    const inicio = window.scrollY + elemento.getBoundingClientRect().top;
    window.scrollTo({ top: inicio + progresso * distancia, behavior: "instant" });
  }, posicao);
}

async function transformacaoVisual(cena) {
  return cena.evaluate((elemento) => {
    const midia = elemento.children[1].firstElementChild;
    const { m12, m41: x, m42: y } = new DOMMatrixReadOnly(getComputedStyle(midia).transform);
    return { x, y, angulo: Math.asin(m12) };
  });
}

test("a imagem anterior desce e a próxima entra inclinada enquanto o texto aparece", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#sobre");
  await expect(page.locator("#sobre h2")).toHaveText("A notícia passa.O entendimento fica.");
  const secao = page.locator("#sobre");
  const percurso = secao.locator("[data-rolagem]");
  const palco = percurso.locator(":scope > div").last();
  const capa = palco.locator(":scope > div").first();
  const cenas = percurso.locator("article");
  const noticia = cenas.nth(0).locator("h3").locator("..");
  const conceito = cenas.nth(1).locator("h3").locator("..");

  await expect(capa).toHaveCSS("opacity", "1");
  await expect(noticia).toHaveCSS("opacity", "0");
  await page.mouse.move(1100, 450);
  await page.mouse.wheel(0, 780);
  await expect(capa).toHaveCSS("opacity", "0");
  await expect(noticia).toHaveCSS("opacity", "1");

  await rolarAteCena(percurso, 0);
  await page.locator("#sobre").getByRole("link", { name: "Ver como funciona" }).click();
  await expect(page).toHaveURL(/\/#funcionalidades$/);
  await expect(noticia).toHaveCSS("opacity", "1");

  await expect(cenas).toHaveCount(3);
  await expect(cenas.first()).toContainText("Ao ler");
  await expect(cenas.nth(1)).toContainText("Na próxima notícia");
  await expect(cenas.last()).toContainText("Na hora de revisar");
  await expect(cenas.first().getByRole("heading")).toBeInViewport();
  await rolarAteCena(percurso, 1);
  await expect(noticia).toHaveCSS("opacity", "1");
  await expect(conceito).toHaveCSS("opacity", "0");

  await expect(palco).toHaveCSS("position", "sticky");
  const distanciaEntreCenas = await percurso.evaluate(
    (elemento) =>
      (elemento.offsetHeight - elemento.lastElementChild.offsetHeight) /
      Number(elemento.style.getPropertyValue("--cenas")),
  );
  await page.mouse.move(1100, 450);
  await page.mouse.wheel(0, Math.round(distanciaEntreCenas * 0.36));
  await expect.poll(async () => (await transformacaoVisual(cenas.nth(0))).y).toBeGreaterThan(0);
  expect((await transformacaoVisual(cenas.nth(0))).angulo).toBeLessThan(0);
  const imagemEntrando = await transformacaoVisual(cenas.nth(1));
  expect(imagemEntrando.y).toBeLessThan(0);
  expect(imagemEntrando.angulo).toBeGreaterThan(0);
  expect((await palco.boundingBox()).y).toBeCloseTo(0);
  await expect(conceito).toHaveCSS("opacity", "0");

  await rolarAteCena(percurso, 1.47);
  await expect(noticia).toHaveCSS("opacity", "0");
  await expect(conceito).toHaveCSS("opacity", /^0\.\d+$/);
  expect((await transformacaoVisual(cenas.nth(1))).y).toBeLessThan(0);

  await rolarAteCena(percurso, 1.64);
  await expect.poll(() => transformacaoVisual(cenas.nth(1))).toEqual({ x: 0, y: 0, angulo: 0 });
  await expect(conceito).toHaveCSS("opacity", "1");

  await rolarAteCena(percurso, 2);
  await expect(conceito).toHaveCSS("opacity", "1");
  await rolarAteCena(percurso, 1);
  await expect(noticia).toHaveCSS("opacity", "1");

  await rolarAteCena(percurso, 3);
  await expect(cenas.last()).toHaveAttribute("data-texto-visivel", "");
  const telaAprendizado = cenas.last().getByRole("img", { name: /Tela de Aprendizado/ });
  await expect(telaAprendizado).toBeInViewport();
  await expect.poll(() => telaAprendizado.evaluate((image) => image.naturalWidth)).toBe(1280);
  await expect(secao.getByRole("link", { name: "Explorar a demonstração" })).toHaveCount(0);

  await secao.evaluate((elemento) => {
    const fim = window.scrollY + elemento.getBoundingClientRect().bottom;
    window.scrollTo({ top: fim + 20, behavior: "instant" });
  });
  await expect(secao).not.toBeInViewport();
  await expect(capa).toHaveCSS("opacity", "1");

  await rolarAteCena(percurso, 4);
  await expect(capa.getByRole("heading")).toBeInViewport();
  await expect(cenas.last().locator("h3").locator("..")).toHaveCSS("opacity", "0");
  await capa.getByRole("link", { name: "Ver como funciona" }).click();
  await expect(noticia).toHaveCSS("opacity", "1");

  await page.locator("#inicio").getByRole("link", { name: "Wisen, página inicial" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#inicio")).toBeInViewport();
});

test("mesmo numa tela estreita e baixa o palco fica fixo com o texto ao lado", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await page.goto("/como-funciona");
  await expect(page).toHaveURL(/\/#funcionalidades$/);
  const percurso = page.locator("#sobre [data-rolagem]");
  const painel = percurso.locator("article").first();
  await expect(painel).toHaveAttribute("data-texto-visivel", "");
  await expect(painel).toBeAttached();
  const telaNoticia = painel.getByRole("img");
  await expect(telaNoticia).toBeInViewport();
  await expect.poll(() => telaNoticia.evaluate((image) => image.naturalWidth)).toBe(430);
  const visual = await telaNoticia.boundingBox();
  const titulo = await painel.getByRole("heading").boundingBox();
  expect(titulo.x + titulo.width).toBeLessThan(visual.x);
  expect(visual.y).toBeLessThan(titulo.y + titulo.height);
  expect(visual.y + visual.height).toBeGreaterThan(titulo.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("com movimento reduzido o palco troca as cenas sem deslocamento gradual", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#funcionalidades");
  const secao = page.locator("#sobre");
  const percurso = secao.locator("[data-rolagem]");
  const cenas = percurso.locator("article");
  const noticia = cenas.first().locator("h3").locator("..");
  await expect(cenas).toHaveCount(3);
  await rolarAteCena(percurso, 1.45);
  await expect.poll(() => transformacaoVisual(cenas.first())).toEqual({ x: 0, y: 0, angulo: 0 });
  await expect(noticia).toHaveCSS("opacity", "1");
  await rolarAteCena(percurso, 1.7);
  await expect.poll(() => transformacaoVisual(cenas.nth(1))).toEqual({ x: 0, y: 0, angulo: 0 });
  await expect(noticia).toHaveCSS("opacity", "0");
  await expect(cenas.nth(1).locator("h3").locator("..")).toHaveCSS("opacity", "1");
  await rolarAteCena(percurso, 2);
  await expect(cenas.nth(1).locator("h3").locator("..")).toHaveCSS("opacity", "1");
  await expect(percurso.locator(":scope > div").last()).toHaveCSS("position", "sticky");
});
