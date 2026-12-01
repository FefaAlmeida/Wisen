import { expect, test } from "@playwright/test";

test("oferta aparece na landing e no cadastro e gera Pix avulso no checkout", async ({ page }) => {
  const offer = {
    endsAt: new Date(Date.now() + 86_400_000).toISOString(),
    serverNow: new Date().toISOString(),
    amountCents: 200,
  };
  let billing = { enabled: true, plan: "free", subscription: null, offer };
  await page.route("**/api/billing/offer", (route) => route.fulfill({ json: { offer } }));
  await page.route("**/api/billing", (route) => route.fulfill({ json: billing }));
  await page.route("**/api/billing/pix", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      plan: "pro",
      cpf: "12345678909",
      offerEndsAt: offer.endsAt,
    });
    billing = {
      ...billing,
      subscription: {
        plan: "pro",
        state: "pending",
        method: "pix",
        introAmountCents: 200,
        pix: {
          code: "codigo-pix-teste",
          image:
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
          expiresAt: new Date(Date.now() + 2_100_000).toISOString(),
        },
      },
    };
    return route.fulfill({ json: billing });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#planos");
  const landingPlans = page.getByRole("region", { name: /escolha seu plano/i });
  await expect(landingPlans.getByRole("timer")).toBeVisible();
  await expect(landingPlans.getByRole("radio", { name: /Pro.*2,00.*19,99/ })).toBeChecked();
  await landingPlans.getByRole("link", { name: "Continuar" }).click();
  await page.getByLabel("E-mail").fill(`pix-${Date.now()}@example.test`);
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  await next.click();
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste-segura");
  await next.click();
  await expect(page.getByRole("timer")).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "Como você quer pagar?" })).toBeVisible();
  await page.getByText("Pix", { exact: true }).click();
  await next.click();
  await expect(page.getByText("Pagamento único, sem renovação automática.")).toBeVisible();
  await page.getByLabel("CPF de quem vai pagar").fill("123.456.789-09");
  await page.getByRole("button", { name: "Gerar código Pix" }).click();
  await expect(page.getByRole("img", { name: "QR Code para pagar com Pix" })).toBeVisible();
  await expect(page.getByLabel("Pix Copia e Cola")).toHaveValue("codigo-pix-teste");
  await expect(page.getByRole("button", { name: "Copiar código Pix" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Pix Copia e Cola")).toHaveValue("codigo-pix-teste");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
