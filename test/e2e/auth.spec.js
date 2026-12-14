import { expect, test } from "@playwright/test";
import { createPool } from "../../backend/src/database/index.js";
import { chooseFreePlan } from "./auth-helpers.js";

let clientNumber = 1;
test.beforeEach(async ({ page }) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `10.50.0.${clientNumber++}` });
});

test("endereços antigos preservam o destino e recuperação continua disponível", async ({
  page,
}) => {
  for (const path of ["/paginaLogin", "/paginaCadastro"]) {
    await page.goto(`${path}?next=%2FpaginaGuardados`);
    await expect(page).toHaveURL(/\/auth\?next=%2FpaginaGuardados$/);
    await expect(page.getByLabel("Senha", { exact: true })).toHaveCount(0);
  }
  const email = `recovery-${Date.now()}@example.test`;
  await page.request.post("/api/auth/register", { data: { email, password: "senha-segura-123" } });
  await page.context().clearCookies();
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Que bom te ver de novo.");
  await page.getByRole("button", { name: "Esqueci minha senha" }).click();
  await expect(page).toHaveURL(/\/auth\?next=%2FpaginaGuardados$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Recupere seu acesso.");
  await expect(page.getByLabel("E-mail")).toHaveValue(email);
});

test("onboarding retoma nome pendente e mantém nome salvo após recarregar", async ({ page }) => {
  const email = `resume-${Date.now()}@example.test`;
  await page.request.post("/api/auth/register", { data: { email, password: "senha-segura-123" } });
  await page.goto("/paginaInicialCliente");
  await expect(page.getByRole("textbox", { name: "Nome Completo" })).toBeVisible();
  await page.reload();
  await page.getByRole("textbox", { name: "Nome Completo" }).fill("Lia");
  await page.getByRole("combobox", { name: "Localização" }).fill("sao paulo brasil");
  await page.getByRole("option", { name: "São Paulo, Brasil", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName("Quais assuntos interessam a você?");
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveAccessibleName("Quais assuntos interessam a você?");
  const profile = await (await page.request.get("/api/auth/profile")).json();
  expect(profile.user.name).toBe("Lia");
  expect(profile.preferences.onboardingCompleted).toBe(false);
});

test("cadastro Free permite tentar novamente após o servidor ficar indisponível", async ({
  page,
}) => {
  await page.route("**/api/auth/register", (route) => route.fulfill({ status: 502 }), { times: 2 });
  await page.goto("/auth?plan=free");
  await page.getByLabel("E-mail").fill(`free-retry-${Date.now()}@example.test`);
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  await next.click();
  await page.getByLabel("Senha", { exact: true }).fill("senha-segura-123");
  await next.click();

  const alert = page.getByRole("alert").filter({ hasText: "temporariamente indisponível" });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const response = page.waitForResponse("**/api/auth/register");
    await next.click();
    expect((await response).status()).toBe(502);
    await expect(alert).toBeVisible();
    await expect(
      page.getByRole("alert").filter({ hasText: /solicitação|indisponível/ }),
    ).toHaveCount(1);
    await expect(page.getByRole("radio", { name: "Free", exact: true })).toBeChecked();
  }

  await next.click();
  await expect(page.getByRole("heading", { name: "Nome Completo" })).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(alert).toHaveCount(0);
});

test("cadastro, rota privada, busca, logout e login funcionam no navegador", async ({ page }) => {
  const email = `playwright-${Date.now()}@example.test`;
  const password = "senha-de-playwright-123";

  await page.goto("/auth");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await chooseFreePlan(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("textbox", { name: "Nome Completo" }).fill("Pessoa Playwright");
  await page.getByRole("combobox", { name: "Localização" }).fill("sao paulo brasil");
  await page.getByRole("option", { name: "São Paulo, Brasil", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  const onboarding = page.getByRole("region", { name: "Personalize sua experiência" });
  await expect(onboarding).toBeVisible();
  await onboarding.getByRole("button", { name: "Economia", exact: true }).click();
  await onboarding.getByRole("button", { name: "Juros", exact: true }).click();
  await onboarding.getByRole("button", { name: "Tecnologia", exact: true }).click();
  await onboarding.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Entendo o básico").check();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await expect(page).toHaveURL(/\/paginaInicialCliente$/);
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Conceitos" }),
  ).toBeVisible();

  const sessionCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === "wisen_session",
  );
  expect(sessionCookie?.httpOnly).toBe(true);

  const createdSearch = await page.evaluate(async () => {
    const response = await fetch("/api/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "inflação e taxa de juros" }),
    });
    return { status: response.status, body: await response.json() };
  });
  expect(createdSearch.status).toBe(202);
  expect(createdSearch.body.status).toBe("pending");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Ver depois", exact: true }).click();
  await page.getByRole("button", { name: "Abrir menu de navegação" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Conceitos" }).click();
  await expect(page).toHaveURL(/\/paginaBiblioteca$/);
  await expect(page.getByRole("heading", { name: /Biblioteca de conceitos/ })).toBeVisible();

  await page.getByRole("button", { name: "Abrir menu do perfil" }).click();
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await expect(page).toHaveURL(/\/auth$/);
  expect((await page.context().cookies()).some((cookie) => cookie.name === "wisen_session")).toBe(
    false,
  );

  await page.goto("/paginaGuardados");
  await expect(page).toHaveURL(/\/auth\?next=/);
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: /^entrar/i }).click();
  await expect(page).toHaveURL(/\/paginaGuardados$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const session = await page.request.get("/api/auth/session");
  expect(session.ok()).toBe(true);
  expect((await session.json()).user.email).toBe(email);
});

test("formulário impede senha curta no navegador", async ({ page }) => {
  await page.goto("/auth");
  await page.getByLabel("E-mail").fill(`senha-curta-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Senha", { exact: true }).fill("1234567");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByLabel("Senha", { exact: true })).toBeFocused();
});

test("rotas de administração exigem sessão e papel de administrador", async ({ page }) => {
  await page.goto("/auth");
  await page.getByLabel("E-mail").fill(`admin-route-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste-123");
  await chooseFreePlan(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole("textbox", { name: "Nome Completo" })).toBeVisible();

  await page.goto("/paginaGestaoUsuariosAdm");
  await expect(page).toHaveURL(/\/paginaInicialCliente$/);

  await page.context().clearCookies();
  await page.goto("/paginaGestaoUsuariosAdm");
  await expect(page).toHaveURL(/\/auth\?next=/);
});

test("landing oferece entrada unificada em desktop e celular", async ({ page }) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const navigation = page.getByRole("navigation", { name: "Navegação da plataforma" });
    await navigation.getByRole("link", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/auth$/);
    await expect(page.getByRole("button", { name: "Continuar", exact: true })).toBeVisible();
  }
});

test("landing oferece acesso e navegação funcional em desktop e celular", async ({ page }) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const navigation = page.getByRole("navigation", { name: "Navegação da plataforma" });
    await expect(navigation.getByRole("link", { name: "Entrar", exact: true })).toBeVisible();
    await expect(navigation.getByRole("link")).toHaveCount(1);
    const menu = navigation.getByRole("button", { name: "Abrir menu", exact: true });
    if (width === 390) {
      await expect(menu).toBeVisible();
    } else {
      await expect(menu).toBeHidden();
    }

    const heroImage = page.locator('#inicio img[src="/globoWisen-landing-2048.webp"]');
    await expect.poll(() => heroImage.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.getByRole("link", { name: "Conheça o Wisen" }).click();
    await expect(page).toHaveURL(/\/#sobre$/);
    await expect(page.locator("#sobre h2")).toBeInViewport();
    await page.getByRole("link", { name: "Ver como funciona", exact: true }).click();
    await expect(page).toHaveURL(/\/#funcionalidades$/);
    await expect(page.getByRole("heading", { name: /Acompanhe assuntos/ })).toBeInViewport();

    if (width === 390) {
      await menu.click();
      const mobileMenu = navigation.getByRole("list");
      await expect(mobileMenu.getByRole("link")).toHaveCount(6);
      await mobileMenu.getByRole("link", { name: "Sobre", exact: true }).click();
      await expect(page).toHaveURL(/\/#sobre$/);
      await expect(mobileMenu).toBeHidden();
    }

    await navigation.getByRole("link", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/auth$/);
  }
  await page.goto("/");
  await expect(page.locator('a[href="/paginaLanding"]')).toHaveCount(0);
});

test("perfil salva cartões independentemente, mantém alterações e encerra sessão", async ({
  page,
}) => {
  const email = `profile-${Date.now()}@example.test`;
  await page.goto("/auth");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-perfil-123");
  await chooseFreePlan(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("textbox", { name: "Nome Completo" }).fill("Pessoa Perfil");
  await page.getByRole("combobox", { name: "Localização" }).fill("sao paulo brasil");
  await page.getByRole("option", { name: "São Paulo, Brasil", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  for (const name of ["Economia", "Juros", "Saúde"]) {
    await page.getByRole("button", { name, exact: true }).click();
  }
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Entendo o básico").check();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await expect(page).toHaveURL(/\/paginaInicialCliente$/);
  await page.goto("/paginaPerfil");
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Pessoa Perfil");
  await page.getByLabel("Nome", { exact: true }).fill("Nome ainda não salvo");
  await page.getByRole("button", { name: "Saúde", exact: true }).click();
  await page.getByRole("button", { name: "Tecnologia", exact: true }).click();
  await page.getByRole("button", { name: "Salvar interesses" }).click();
  await expect(page.getByText("Assuntos de interesse salvos.")).toBeVisible();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Nome ainda não salvo");
  let response = await page.request.get("/api/auth/profile");
  expect((await response.json()).user.name).toBe("Pessoa Perfil");
  await page.getByRole("switch", { name: "Resumo semanal" }).click();
  await page.getByRole("button", { name: "Salvar notificações" }).click();
  await expect(page.getByText("Notificações salvas.")).toBeVisible();
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Perfil atualizado com sucesso!")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Nome ainda não salvo");
  await expect(page.getByRole("switch", { name: "Resumo semanal" })).toBeChecked();
  response = await page.request.get("/api/auth/profile");
  expect((await response.json()).preferences.interests).toEqual([
    "Economia",
    "Juros",
    "Tecnologia",
  ]);
  await page.getByRole("button", { name: /Encerrar sessão/ }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await page.goto("/paginaPerfil");
  await expect(page).toHaveURL(/\/auth\?next=/);
});

test("admin fica na administração e pode sair em desktop e celular", async ({ page }) => {
  const email = `admin-isolation-${Date.now()}@example.test`;
  const password = "senha-admin-isolado-123";
  const registered = await page.request.post("/api/auth/register", {
    data: { name: "Administrador", email, password },
  });
  expect(registered.status()).toBe(201);
  const { user } = await registered.json();
  const pool = createPool(process.env.DATABASE_URL);
  try {
    await pool.query("UPDATE users SET role='admin' WHERE id=$1", [user.id]);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/auth?next=%2FpaginaInicialCliente");
      await page.getByLabel("E-mail").fill(email);
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await page.getByLabel("Senha", { exact: true }).fill(password);
      await page.getByRole("button", { name: /^entrar/i }).click();
      await expect(page).toHaveURL(/\/paginaInicioAdm$/);
      if (width === 1280)
        await page
          .getByRole("dialog", { name: "Boas-vindas à administração do Wisen" })
          .getByRole("button", { name: "Ver depois", exact: true })
          .click();
      await page.getByRole("button", { name: "Abrir menu do perfil" }).click();
      await expect(page.getByRole("link", { name: "Meu perfil" })).toHaveAttribute(
        "href",
        "/paginaPerfilAdm",
      );
      for (const path of ["/paginaInicialCliente", "/paginaPerfil", "/paginaSessaoRevisao"]) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/paginaInicioAdm$/);
      }
      expect((await page.request.get("/api/feed")).status()).toBe(403);
      expect((await page.request.get("/api/admin/overview")).status()).toBe(200);
      const dashboard = await page.request.get("/api/admin/dashboard");
      expect(dashboard.status()).toBe(200);
      const { metrics } = await dashboard.json();
      const indicators = page.getByRole("region", { name: "Indicadores da visão geral" });
      await expect(indicators.getByRole("heading")).toHaveCount(5);
      await expect(
        indicators.getByRole("listitem").filter({ hasText: "Novos usuários" }),
      ).toContainText(metrics.new_users.toLocaleString("pt-BR"));
      for (const name of [
        "Evolução dos usuários",
        "Temas mais acessados",
        "Atividade recente",
        "Usuários mais ativos",
        "Conteúdos mais acessados",
        "Conceitos com mais lacunas",
      ]) {
        await expect(page.getByRole("heading", { name })).toBeVisible();
      }
      await expect(page.getByRole("link", { name: "Ver todos" })).toHaveAttribute(
        "href",
        "/paginaGestaoUsuariosAdm",
      );
      await page.getByRole("button", { name: "Abrir menu do perfil" }).click();
      await page.getByRole("button", { name: "Sair da conta", exact: true }).click();
      await expect(page).toHaveURL(/\/auth$/);
      expect((await page.request.get("/api/auth/session")).status()).toBe(401);
    }
  } finally {
    await pool.end();
  }
});

test("gestão de usuários mostra o cadastro e a foto de perfil salvos", async ({ page }) => {
  const email = `admin-avatar-${Date.now()}@example.test`;
  const password = "senha-admin-avatar-123";
  const registered = await page.request.post("/api/auth/register", {
    data: { name: "Pessoa com Foto", email, password },
  });
  expect(registered.status()).toBe(201);
  const { user } = await registered.json();
  const avatarUrl = `/api/admin/users/${user.id}/avatar`;
  const photo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=";
  const uploaded = await page.request.put("/api/auth/avatar", {
    data: { avatarDataUrl: photo },
  });
  expect(uploaded.status()).toBe(200);
  expect((await page.request.get("/api/admin/users")).status()).toBe(403);
  expect((await page.request.get(avatarUrl)).status()).toBe(403);

  const pool = createPool(process.env.DATABASE_URL);
  try {
    await pool.query("UPDATE users SET role='admin' WHERE id=$1", [user.id]);
  } finally {
    await pool.end();
  }
  await page.route("**/api/account/status", (route) =>
    route.fulfill({ json: { aiProvider: "mock" } }),
  );
  await page.goto("/paginaGestaoUsuariosAdm");
  await page
    .getByRole("dialog", { name: "Boas-vindas à administração do Wisen" })
    .getByRole("button", { name: "Ver depois", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Buscar usuários por nome ou e-mail" }).fill(email);
  const account = page.getByRole("row").filter({ hasText: email });
  await expect(account).toContainText("Pessoa com Foto");
  const avatar = account.locator("img");
  await expect(avatar).toBeVisible();
  await expect(avatar).toHaveAttribute("src", avatarUrl);
  await expect.poll(() => avatar.evaluate((image) => image.naturalWidth)).toBe(1);

  const removed = await page.request.put("/api/auth/avatar", { data: { avatarDataUrl: null } });
  expect(removed.status()).toBe(200);
  expect((await page.request.get(avatarUrl)).status()).toBe(404);
  await page.reload();
  await page.getByRole("textbox", { name: "Buscar usuários por nome ou e-mail" }).fill(email);
  await expect(account.getByText("PC", { exact: true })).toBeVisible();
});

test("onboarding no celular exige três interesses e uma opção de familiaridade", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.post("/api/auth/register", {
    data: {
      name: "Pessoa Onboarding",
      email: `skip-${Date.now()}@example.test`,
      password: "senha-onboarding-123",
    },
  });
  await page.goto("/paginaInicialCliente");
  await expect(page.getByRole("button", { name: "Pular esta etapa" })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Localização" }).fill("sao paulo brasil");
  await page.getByRole("option", { name: "São Paulo, Brasil", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Continuar", exact: true })).toBeDisabled();
  for (const name of ["Economia", "Juros", "Tecnologia"]) {
    await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
  }
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName(
    "Como você se sente ao ler sobre economia?",
  );
  await expect(page.getByRole("button", { name: "Concluir", exact: true })).toBeDisabled();
  await page.getByLabel("Estou começando").check();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Boas-vindas ao Wisen!" })
    .getByRole("button", { name: "Ver depois", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Suas notícias/ })).toBeVisible();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/auth/profile")).json()).preferences
          .onboardingCompleted,
    )
    .toBe(true);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("comparação horizontal preserva dimensões e fica inteira no desktop", async ({ page }) => {
  await page.goto("/auth?plan=pro");
  await page.getByLabel("E-mail").fill(`layout-${Date.now()}@example.test`);
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  await next.click();
  await page.getByLabel("Senha", { exact: true }).fill("senha-segura-123");
  await next.click();
  const heading = page.getByRole("heading", { name: "Escolha seu plano", exact: true });
  await expect(heading).toHaveCSS("text-align", "center");
  await expect(page.getByRole("radio", { name: /^Pro/ })).toBeChecked();
  const cards = page.getByRole("group", { name: "Planos do Wisen" }).locator("article");
  for (const [width, height] of [
    [768, 600],
    [879, 968],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = () =>
      cards.evaluateAll((elements) =>
        elements.map((element) => ({
          width: element.offsetWidth,
          height: element.offsetHeight,
          top: element.offsetTop,
        })),
      );
    const before = await bounds();
    expect(before).toHaveLength(3);
    expect(before.every((card) => JSON.stringify(card) === JSON.stringify(before[0]))).toBe(true);
    for (const label of await cards.locator("label").all()) {
      await label.click();
      expect(await bounds()).toEqual(before);
    }
    await expect(next).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  }
});

test("checkout usa token do SDK, restaura pendência e confirma assinatura no perfil", async ({
  page,
}) => {
  const email = `checkout-${Date.now()}@example.test`;
  let billing = {
    enabled: true,
    testMode: true,
    publicKey: "test-key",
    plan: "free",
    subscription: null,
  };
  let attempts = 0;
  let rejectFirstAttempt;
  const firstAttempt = new Promise((resolve) => {
    rejectFirstAttempt = resolve;
  });
  await page.route("**/api/billing", (route) => route.fulfill({ json: billing }));
  await page.route("**/api/billing/subscribe", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      plan: "pro",
      cardToken: "sdk-generated-token",
    });
    if (++attempts === 1) {
      await firstAttempt;
      return route.fulfill({ status: 409, json: { message: "O cartão não pôde ser autorizado." } });
    }
    billing = { ...billing, subscription: { plan: "pro", state: "authorized" } };
    return route.fulfill({ json: billing });
  });
  await page.route("https://sdk.mercadopago.com/js/v2", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `const pendingFields = [];
    let documentRequests = 0;
    window.releaseCheckoutFields = () => pendingFields.forEach((ready) => ready());
    window.MercadoPago = class {
      getIdentificationTypes() {
        if (++documentRequests === 1) {
          return new Promise((_, reject) => {
            window.failCheckoutDocuments = () => reject(new Error("Tipos indisponíveis"));
          });
        }
        return Promise.resolve([{ id: 'CPF', name: 'CPF' }]);
      }
      fields = {
        create(_field, options) { const callbacks = {}; let frame; return {
          on(event, handler) { callbacks[event] = handler; },
          mount(id) {
            frame = document.createElement('iframe');
            frame.title = options.srLabel;
            frame.style.cssText = "border:0; width:100%; height:100%; display:block";
            document.getElementById(id).append(frame);
            const doc = frame.contentDocument;
            doc.body.style.margin = '0';
            const input = doc.createElement('input');
            input.setAttribute('aria-label', options.srLabel);
            input.placeholder = options.placeholder;
            input.style.cssText = 'width:100%;height:32px;border:0;font:16px Arial;background:transparent';
            for (const event of ['focus', 'blur']) {
              input.addEventListener(event, () => callbacks[event]?.());
            }
            doc.body.append(input);
            pendingFields.push(callbacks.ready);
          },
          unmount() { frame?.remove(); }
        }; },
        createCardToken() { return Promise.resolve({ id: 'sdk-generated-token' }); }
      };
    }`,
    }),
  );
  await page.setViewportSize({ width: 1043, height: 703 });
  await page.goto("/auth?plan=pro");
  await page.getByLabel("E-mail").fill(email);
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  await next.click();
  await expect(page.getByRole("heading", { name: "Crie sua senha" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Planos do Wisen" })).toHaveCount(0);
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste-segura");
  await next.click();
  await expect(page.getByRole("heading", { name: "Escolha seu plano", exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: /^Pro/ })).toBeChecked();
  await next.click();
  await expect(page.getByRole("heading", { name: "Como você quer pagar?" })).toBeVisible();
  await page.getByText("Cartão de crédito", { exact: true }).click();
  await next.click();
  await expect(page.getByRole("heading", { name: "Faça o pagamento", exact: true })).toHaveCSS(
    "text-align",
    "center",
  );
  const pay = page.getByRole("button", { name: "Continuar", exact: true });
  const back = page.getByRole("button", { name: "Voltar", exact: true });
  await expect(pay).toBeDisabled();
  await expect(page.getByText("Carregando os campos do cartão.")).toBeVisible();
  const holder = page.getByLabel("Nome do titular");
  const document = page.getByLabel("Número do documento");
  await holder.fill("Pessoa Teste");
  await document.fill("12345678909");
  const number = page.frameLocator('iframe[title="Número do cartão"]').getByRole("textbox");
  await page.frameLocator('iframe[title="CVV"]').getByRole("textbox").waitFor();
  await page.evaluate(() => window.releaseCheckoutFields());
  await number.fill("1234 5678 9012 3456");
  await expect(pay).toBeDisabled();
  await expect(page.getByRole("combobox", { name: "Documento", exact: true })).toBeDisabled();
  await page.evaluate(() => window.failCheckoutDocuments());
  await expect(page.getByText("Não foi possível carregar os tipos de documento.")).toBeVisible();
  await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
  await expect(number).toHaveValue("1234 5678 9012 3456");
  await expect(holder).toHaveValue("Pessoa Teste");
  await expect(document).toHaveValue("12345678909");
  await expect(pay).toBeEnabled();
  await expect(pay).toBeInViewport({ ratio: 1 });
  await expect(back).toBeInViewport({ ratio: 1 });
  await expect(pay).toHaveAccessibleDescription(/renovação automática/i);
  const formColumn = await page.getByRole("region", { name: "Cartão de crédito" }).boundingBox();
  const summaryColumn = await page.getByRole("region", { name: "Plano Pro" }).boundingBox();
  expect(formColumn.width).toBeCloseTo(summaryColumn.width, 1);
  expect(formColumn.height).toBeCloseTo(summaryColumn.height, 1);
  const preview = page.locator("[data-card-preview]");
  await expect(preview).toHaveAttribute("data-card-preview", "front");
  const expiration = page.frameLocator('iframe[title="Validade"]').getByRole("textbox");
  await expiration.click();
  await expiration.fill("1130");
  await expect(preview).toHaveAttribute("data-card-preview", "back");
  await expect(preview.locator('[data-active="true"]')).toContainText("Validade");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(preview.locator(":scope > div")).toHaveCSS("transition-duration", "0s");
  await page.keyboard.press("Tab");
  const cvv = page.frameLocator('iframe[title="CVV"]').getByRole("textbox");
  await expect(cvv).toBeFocused();
  await cvv.fill("123");
  await expect(preview).toHaveAttribute("data-card-preview", "back");
  await expect(preview.locator('[data-active="true"]')).toContainText("CVV");
  await page.getByLabel("Nome do titular").focus();
  await expect(preview).toHaveAttribute("data-card-preview", "front");

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const previewBox = await preview.boundingBox();
    const cardBox = await page.getByLabel("Nome do titular").boundingBox();
    expect(previewBox.y + previewBox.height).toBeLessThan(cardBox.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 1043, height: 703 });
  await pay.click();
  await expect(page.getByRole("button", { name: "Processando…" })).toBeDisabled();
  await expect(back).toBeDisabled();
  await page.locator("form").evaluate((form) => form.requestSubmit());
  await expect.poll(() => attempts).toBe(1);
  rejectFirstAttempt();
  await expect(page.getByText("O cartão não pôde ser autorizado.")).toBeVisible();
  await expect(holder).toHaveValue("Pessoa Teste");
  await expect(number).toHaveValue("1234 5678 9012 3456");
  await expect(expiration).toHaveValue("1130");
  await expect(cvv).toHaveValue("123");
  await pay.click();
  await expect(
    page.getByText("Aguardando confirmação do pagamento", { exact: true }),
  ).toBeVisible();
  expect(attempts).toBe(2);
  await page.reload();
  await expect(
    page.getByText("Aguardando confirmação do pagamento", { exact: true }),
  ).toBeVisible();
  billing = { ...billing, plan: "pro", paidUntil: "2027-01-01T12:00:00Z" };
  await page.goto("/paginaPerfil");
  await expect(page.getByText("Assinatura ativa", { exact: true })).toBeVisible();
  await page.route("**/api/billing/cancel", (route) =>
    route.fulfill({
      json: { ...billing, subscription: { plan: "pro", state: "cancelled" } },
    }),
  );
  await page.getByRole("button", { name: "Cancelar renovação", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByText("Renovação cancelada", { exact: true })).toBeVisible();
  await expect(page.getByText(/Período pago até/)).toBeVisible();
});

test("conta existente confirma o plano da landing depois de digitar a senha", async ({ page }) => {
  const email = `plano-${Date.now()}@example.test`;
  const password = "senha-de-teste-segura";
  const signup = await page.request.post("/api/auth/register", { data: { email, password } });
  expect(signup.status()).toBe(201);
  await page.context().clearCookies();
  await page.route("**/api/billing", (route) =>
    route.fulfill({ json: { enabled: false, plan: "free", subscription: null } }),
  );
  await page.goto("/auth?plan=max");
  await page.getByLabel("E-mail").fill(email);
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  await next.click();
  await expect(page.getByRole("group", { name: "Planos do Wisen" })).toHaveCount(0);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  const selector = page.getByRole("group", { name: "Planos do Wisen" });
  await expect(selector).toBeVisible();
  const max = page.getByRole("radio", { name: /^Max/ });
  await expect(max).toBeChecked();
  await next.click();
  await expect(page.getByRole("heading", { name: "Faça o pagamento" })).toBeVisible();
  await page.getByRole("button", { name: "Voltar", exact: true }).click();
  await page.reload();
  await expect(max).toBeChecked();
});
