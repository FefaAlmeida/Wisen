import { expect, test } from "@playwright/test";

const titulos = [
  "Vá além da manchete",
  "Entenda os conceitos na prática",
  "Conecte uma notícia à próxima",
];

test("os cards de impacto continuam girando quando a transição é interrompida", async ({
  page,
}) => {
  await page.goto("/");
  const carrossel = page.locator("#sobre .swiper-initialized");
  await carrossel.scrollIntoViewIfNeeded();
  const tituloAtivo = carrossel.locator(".swiper-slide-active h3");
  await expect(tituloAtivo).toHaveText(titulos[1]);

  await page.addStyleTag({
    content: "#sobre .swiper-slide-transform { transition: none !important; }",
  });

  await expect(tituloAtivo).toHaveText(titulos[2]);
  await expect(tituloAtivo).toHaveText(titulos[0]);
});

test("movimento reduzido mantém as cartas vizinhas e troca a carta sem transição", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const carrossel = page.locator("#sobre .swiper-initialized");
  await carrossel.scrollIntoViewIfNeeded();

  const proximaCarta = carrossel.locator(".swiper-slide-next article");
  await expect(proximaCarta).toBeVisible();
  await expect(proximaCarta).toBeInViewport();
  const cartaAtiva = carrossel.locator(".swiper-slide-active article");
  await expect(cartaAtiva).toHaveCSS("transition-duration", "0s");
  await expect(cartaAtiva.locator("h3")).toHaveText(titulos[1]);
});
