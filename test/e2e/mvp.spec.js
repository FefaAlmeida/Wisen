import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { generationWorker } from "../../ai/src/generation.js";
import { createPool } from "../../backend/src/database/index.js";
import { decryptMail } from "../../backend/src/modules/accounts/mail-crypto.js";
import { configuration } from "../../backend/src/shared.js";
import { chooseFreePlan } from "./auth-helpers.js";

const pool = createPool(process.env.DATABASE_URL);
let eventId, conceptId, articleId;
test.beforeAll(async () => {
  const source = (
    await pool.query(
      "INSERT INTO sources(slug,name,feed_url,attribution,internal_reading) VALUES($1,'Fonte de teste',$2,'Fonte de teste',true) RETURNING id",
      [`e2e-${randomUUID()}`, `https://example.test/${randomUUID()}`],
    )
  ).rows[0];
  eventId = (
    await pool.query(
      "INSERT INTO events(title,summary,status,started_at,topics,curated) VALUES('Decisão de juros no teste','O comitê anunciou uma decisão sobre a taxa de juros.','processed',now(),'{Juros}',true) RETURNING id",
    )
  ).rows[0].id;
  articleId = (
    await pool.query(
      "INSERT INTO articles(source_id,url,title,content,processing_status,published_at) VALUES($1,$2,'Publicação sobre juros','Os juros representam o custo do crédito. A decisão pode influenciar o consumo e a atividade econômica.','processed',now()) RETURNING id",
      [source.id, `https://example.test/${randomUUID()}`],
    )
  ).rows[0].id;
  await pool.query("INSERT INTO event_articles(article_id,event_id) VALUES($1,$2)", [
    articleId,
    eventId,
  ]);
  conceptId = (
    await pool.query(
      "INSERT INTO concepts(name,description) VALUES($1,'Juros representam o custo do crédito.') RETURNING id",
      [`Juros do teste ${randomUUID()}`],
    )
  ).rows[0].id;
  await pool.query(
    "INSERT INTO event_concepts(event_id,concept_id,source_type,source_id,method,confidence) VALUES($1,$2,'article',$3,'fixture',1)",
    [eventId, conceptId, articleId],
  );
  for (let n = 0; n < 4; n++)
    await pool.query(
      'INSERT INTO question_bank(concept_id,prompt,options,correct_index,explanation,rubric) VALUES($1,$2,\'["Custo do crédito","Salário","Imposto","Câmbio"]\',0,\'Juros são o custo do crédito.\',\'Identificar custo do crédito\')',
      [conceptId, `Questão ${n + 1}: o que representam juros?`],
    );
});
test.afterAll(async () => {
  await pool.end();
});
test("a demonstração pública carrega a notícia publicada no banco", async ({ page }) => {
  await page.goto("/#sobre");
  await page.getByRole("link", { name: "Demonstração", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Suas notícias.*Seu aprendizado/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Seu feed de hoje" })).toBeVisible();
  await page.getByRole("link", { name: "Explorar notícias" }).click();
  await expect(page.getByRole("heading", { name: "Notícias", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Decisão de juros no teste" }).click();
  await expect(page.getByRole("heading", { name: "Decisão de juros no teste" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Fonte: Fonte de teste" })).toBeVisible();
});
test("ciclo real de leitura, lacuna, revisão e adaptação persiste no navegador", async ({
  page,
}) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": "10.51.0.1" });
  const email = `mvp-browser-${randomUUID()}@example.test`;
  await page.goto("/auth");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Senha", { exact: true }).fill("senha-do-mvp-123");
  await chooseFreePlan(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("textbox", { name: "Nome Completo" }).fill("Leitor de Economia");
  await page.getByRole("combobox", { name: "Localização" }).fill("sao paulo brasil");
  await page.getByRole("option", { name: "São Paulo, Brasil", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  const onboarding = page.getByRole("region", { name: "Personalize sua experiência" });
  await onboarding.getByRole("button", { name: "Economia", exact: true }).click();
  await onboarding.getByRole("button", { name: "Juros", exact: true }).click();
  await onboarding.getByRole("button", { name: "Tecnologia", exact: true }).click();
  await onboarding.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Estou começando").check();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await expect(page).toHaveURL(/\/paginaInicialCliente$/);
  const user = (await pool.query("SELECT * FROM users WHERE email=$1", [email])).rows[0];
  const mail = (await pool.query("SELECT body FROM mail_outbox WHERE user_id=$1", [user.id]))
    .rows[0];
  const text = decryptMail(mail.body, { OPERATIONS_TOKEN: process.env.OPERATIONS_TOKEN });
  const url = new URL(text.match(/https?:\/\/[^\s]+/)[0]);
  await page.goto(`/conta?action=verify&token=${url.searchParams.get("token")}`);
  await page.getByRole("button", { name: "Confirmar e-mail" }).click();
  await expect(page.getByText("E-mail confirmado", { exact: true })).toBeVisible();
  await page.goto(`/paginaEvento?id=${eventId}`);
  await expect(page.getByRole("heading", { name: "Decisão de juros no teste" })).toBeVisible();
  await page.getByRole("button", { name: "Não sei", exact: true }).click();
  await expect(page.getByText(/Lacuna registrada/)).toBeVisible();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Salvo na sua biblioteca")).toBeVisible();
  await page.getByRole("button", { name: "Explicar para mim" }).click();
  const config = configuration({ ...process.env, OPENAI_API_KEY: "fake-key-not-used" });
  await expect
    .poll(async () =>
      Number(
        (
          await pool.query(
            "SELECT count(*) FROM generation_tasks WHERE user_id=$1 AND operation='explanation'",
            [user.id],
          )
        ).rows[0].count,
      ),
    )
    .toBe(1);
  const run = async () => {
    const task = (
      await pool.query(
        "SELECT * FROM generation_tasks WHERE user_id=$1 AND operation='explanation' AND status='pending' ORDER BY created_at DESC LIMIT 1",
        [user.id],
      )
    ).rows[0];
    await generationWorker(pool, config, async (_config, input) => ({
      data: {
        text: input.context.concepts.some((c) => c.status === "mastered")
          ? "Como você já domina juros, vamos conectar a decisão ao consumo."
          : "Juros são o custo do crédito. Vamos entender esse conceito primeiro.",
        concepts: [],
      },
      usage: { input_tokens: 500, output_tokens: 60 },
    }))(task.id);
  };
  await run();
  await expect(
    page.getByText("Juros são o custo do crédito. Vamos entender esse conceito primeiro."),
  ).toBeVisible();
  await page.goto("/paginaRevisoes/nova");
  await page.getByRole("checkbox", { name: /Juros do teste/ }).check();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: /Iniciar revisão/ }).click();
  await expect(page).toHaveURL(/paginaSessaoRevisao\?sessao=/);
  for (let n = 0; n < 4; n++) {
    await page.getByRole("button", { name: /Custo do crédito/ }).click();
    await expect(page.getByRole("status")).toContainText("Resposta correta");
    if (n === 0) {
      await page.reload();
      await expect(page.getByText(/Questão 2 de 4/)).toBeVisible();
      continue;
    }
    await page
      .getByRole("button", { name: n === 3 ? /Concluir revisão/ : /Próxima questão/ })
      .click();
  }
  await expect(page.getByText("4 de 4 respostas corretas")).toBeVisible();
  await page.goto("/paginaRevisoes");
  await expect(page.getByRole("heading", { name: "Central de revisões" })).toBeVisible();
  await page.goto(`/paginaEvento?id=${eventId}`);
  await expect(page.getByText("Dominado", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Explicar para mim" }).click();
  await expect
    .poll(async () =>
      Number(
        (
          await pool.query(
            "SELECT count(*) FROM generation_tasks WHERE user_id=$1 AND status='pending'",
            [user.id],
          )
        ).rows[0].count,
      ),
    )
    .toBe(1);
  await run();
  await expect(page.getByText(/Como você já domina juros/)).toBeVisible();
  await page.goto("/paginaGuardados");
  await expect(page.getByRole("link", { name: "Decisão de juros no teste" })).toBeVisible();
  await page.screenshot({ path: "/tmp/wisen-mvp-event.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/artigo?id=${articleId}`);
  await page
    .getByLabel("Selecione no texto ou cole um trecho deste artigo")
    .fill("Os juros representam o custo do crédito.");
  await expect(page.getByRole("button", { name: "Explicar trecho" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: "/tmp/wisen-mvp-article-mobile.png", fullPage: true });
});

test("o cliente responde à revisão agendada pelo cartão da Home", async ({ page }) => {
  const email = `${randomUUID()}@example.test`;
  const registration = await page.request.post("/api/auth/register", {
    data: { name: "Conta de revisão", email, password: "senha-revisao-e2e-123" },
  });
  expect(registration.status()).toBe(201);
  const {
    rows: [user],
  } = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
  await pool.query("UPDATE users SET country_code='AI' WHERE id=$1", [user.id]);
  await pool.query(
    "UPDATE user_preferences SET interest_onboarding_completed=true,interests=ARRAY['Economia','Juros','Tecnologia'],familiarity='beginner' WHERE user_id=$1",
    [user.id],
  );
  await page.addInitScript(
    (id) => localStorage.setItem(`wisen:client-tour:v1:${id}`, "seen"),
    user.id,
  );
  const {
    rows: [review],
  } = await pool.query(
    `INSERT INTO reviews(user_id,concept_id,due_at,format,question,question_id)
     SELECT $1,q.concept_id,now(),'recognition',jsonb_build_object('prompt',q.prompt,'options',q.options),q.id
     FROM question_bank q WHERE q.concept_id=$2 ORDER BY q.created_at LIMIT 1 RETURNING id`,
    [user.id, conceptId],
  );
  await page.goto("/paginaInicialCliente");
  await page.getByRole("link", { name: /Juros do teste/ }).click();
  await expect(page).toHaveURL(new RegExp(`/paginaRevisoes/hoje\\?id=${review.id}$`));
  await page.getByRole("radio", { name: "Custo do crédito" }).check();
  await page.getByRole("button", { name: "Corrigir resposta" }).click();
  await expect(page.getByText(/Resposta correta/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Esta revisão não está mais pendente.")).toBeVisible();
});
