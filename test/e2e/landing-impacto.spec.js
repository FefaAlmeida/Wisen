import { expect, test } from "@playwright/test";

const primeiraCarta = "Vá além da manchete";
const tempoPorTroca = 2600;
const meioDoCruzamento = 1250;

async function abrirBaralho(page) {
  await page.goto("/");
  const pilha = page.locator("#sobre [aria-hidden=true]").filter({
    has: page.locator("article"),
  });
  await pilha.scrollIntoViewIfNeeded();
  await expect(pilha).toHaveAttribute("data-girando", "");
  const cartas = pilha.locator("article");
  await expect(cartas).toHaveCount(3);
  return cartas;
}

async function lerPosicoes(cartas, instante) {
  return cartas.evaluateAll((elementos, tempo) => {
    for (const carta of elementos) {
      for (const animacao of carta.getAnimations()) {
        animacao.pause();
        animacao.currentTime = tempo;
      }
    }

    return elementos.map((carta) => {
      const estilo = getComputedStyle(carta);
      const matriz = new DOMMatrixReadOnly(estilo.transform);
      return {
        x: matriz.m41,
        y: matriz.m42,
        profundidade: matriz.m43,
        camada: Number(estilo.zIndex),
        opacidade: Number(estilo.opacity),
        brilho: estilo.filter,
      };
    });
  }, instante);
}

test("o leque se abre antes de trocar as três cartas", async ({ page }) => {
  const cartas = await abrirBaralho(page);
  const elementosIniciais = await cartas.elementHandles();
  const [centro, esquerda, direita] = await lerPosicoes(cartas, 0);
  const [, , pontaDireita] = await lerPosicoes(cartas, 806);
  const [saindo, entrando, atras] = await lerPosicoes(cartas, meioDoCruzamento);
  const [, pontaEsquerda] = await lerPosicoes(cartas, 1300);
  const [pontaCentro] = await lerPosicoes(cartas, 1534);
  const [novaDireita, novoCentro, novaEsquerda] = await lerPosicoes(cartas, tempoPorTroca);

  expect(centro.x).toBeCloseTo(0);
  expect(esquerda.x).toBeLessThan(0);
  expect(direita.x).toBeGreaterThan(0);
  expect(pontaDireita.x).toBeGreaterThan(direita.x);
  expect(pontaCentro.x).toBeGreaterThan(direita.x);
  expect(pontaEsquerda.x).toBeLessThan(esquerda.x);
  expect(Math.abs(atras.x)).toBeLessThan(direita.x * 0.35);
  expect(atras.y).toBeLessThan(esquerda.y);
  expect(atras.profundidade).toBeLessThan(direita.profundidade);
  expect(atras.camada).toBeLessThan(saindo.camada);
  expect(atras.camada).toBeLessThan(entrando.camada);
  expect(atras.opacidade).toBeGreaterThan(0.5);
  expect(atras.opacidade).toBeLessThan(direita.opacidade);
  expect(entrando.opacidade).toBeGreaterThan(esquerda.opacidade);
  expect(novaDireita.x).toBeCloseTo(direita.x);
  expect(novoCentro.x).toBeCloseTo(0);
  expect(novoCentro.camada).toBeGreaterThan(novaDireita.camada);
  expect(novaEsquerda.x).toBeCloseTo(esquerda.x);
  expect(centro.brilho).toBe("brightness(1)");
  expect(novoCentro.brilho).toBe(centro.brilho);
  expect(novoCentro.opacidade).toBe(1);
  for (const lateral of [esquerda, direita, novaEsquerda, novaDireita]) {
    expect(lateral.brilho).toBe("brightness(0.64)");
    expect(lateral.opacidade).toBeLessThan(0.8);
  }
  await expect(cartas.first().locator("h3")).toHaveText(primeiraCarta);
  expect(await elementosIniciais[2].evaluate((carta) => carta.isConnected)).toBe(true);

  const [centroEmNovaVolta] = await lerPosicoes(cartas, tempoPorTroca * 3);
  expect(centroEmNovaVolta).toEqual(centro);
});

test("o embaralhamento continua animado com o movimento reduzido do sistema", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const cartas = await abrirBaralho(page);
  const [, esquerda, direita] = await lerPosicoes(cartas, 0);
  const [, entrando, atras] = await lerPosicoes(cartas, meioDoCruzamento);
  const [, novoCentro, novaEsquerda] = await lerPosicoes(cartas, tempoPorTroca);

  expect(Math.abs(atras.x)).toBeLessThan(direita.x * 0.35);
  expect(atras.profundidade).toBeLessThan(direita.profundidade);
  expect(atras.camada).toBeLessThan(entrando.camada);
  expect(novoCentro.x).toBeCloseTo(0);
  expect(novaEsquerda.x).toBeCloseTo(esquerda.x);
});

test("o baralho gira no celular e retoma do mesmo ponto ao voltar à seção", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cartas = await abrirBaralho(page);
  for (const carta of await cartas.all()) {
    await expect(carta).toBeInViewport();
  }
  await expect(cartas.nth(1)).toHaveCSS("z-index", "3");

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(cartas.first()).toHaveCSS("animation-play-state", "paused, paused");

  await cartas.nth(1).scrollIntoViewIfNeeded();
  await expect(cartas.first()).toHaveCSS("animation-play-state", "running");
  await expect(cartas.nth(2)).toHaveCSS("z-index", "3");
});
