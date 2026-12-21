import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { generationWorker } from "../../ai/src/generation.js";
import { mailWorker } from "../../ai/src/mail.js";
import { buildApp } from "../../backend/src/app.js";
import { createPool } from "../../backend/src/database/index.js";
import { accountService } from "../../backend/src/modules/accounts/accounts.js";
import { decryptMail } from "../../backend/src/modules/accounts/mail-crypto.js";
import { budgetService } from "../../backend/src/modules/generation/budget.js";
import { createQueue } from "../../backend/src/queue/index.js";
import { configuration } from "../../backend/src/shared.js";

const pool = createPool(process.env.TEST_DATABASE_URL);
const config = configuration({
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  NODE_ENV: "test",
  OPERATIONS_TOKEN: process.env.TEST_OPERATIONS_TOKEN,
  OPENAI_API_KEY: "test-key-never-sent",
  AI_MONTHLY_LIMIT_BRL: "1",
});
let app, boss, user, cookie;
before(async () => {
  boss = await createQueue(config.DATABASE_URL);
  app = await buildApp({ pool, boss, config, logger: false });
  await app.ready();
  const r = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: "10.80.0.1",
    payload: {
      name: "Pessoa MVP",
      email: `mvp-${randomUUID()}@example.test`,
      password: "senha-muito-segura",
    },
  });
  assert.equal(r.statusCode, 201, r.body);
  user = r.json().user;
  cookie = r.headers["set-cookie"].split(";")[0];
});
after(async () => {
  await app?.close();
  await boss?.stop();
  await pool.end();
});
const call = (url, method = "GET", payload) =>
  app.inject({ url, method, payload, headers: { cookie }, remoteAddress: "10.80.0.2" });
test("admin cadastra fonte RSS, rejeita duplicatas e solicita coleta", async () => {
  const url = "/api/admin/sources";
  const feedUrl = `https://example.test/${randomUUID()}/rss`;
  const payload = { name: " Fonte cadastrada ", feedUrl, enabled: false };
  assert.equal((await app.inject({ url, method: "POST", payload })).statusCode, 401);
  assert.equal((await call(url, "POST", payload)).statusCode, 403);

  const registration = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: "10.80.0.26",
    payload: {
      name: "Admin de fontes",
      email: `admin-${randomUUID()}@example.test`,
      password: "senha-de-admin-123",
    },
  });
  assert.equal(registration.statusCode, 201, registration.body);
  const adminId = registration.json().user.id;
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [adminId]);
  const headers = { cookie: registration.headers["set-cookie"].split(";")[0] };
  const create = (payload) => app.inject({ url, method: "POST", payload, headers });

  assert.equal((await create({ ...payload, feedUrl: "file:///feed.xml" })).statusCode, 400);
  const response = await create({ ...payload, feedUrl: `${feedUrl}#topo` });
  assert.equal(response.statusCode, 201, response.body);
  const source = response.json();
  assert.equal(source.name, "Fonte cadastrada");
  assert.equal(source.feed_url, feedUrl);
  assert.equal(source.enabled, false);
  assert.equal(source.internal_reading, false);
  assert.equal((await create(payload)).statusCode, 409);

  await pool.query(
    `INSERT INTO sources(slug,name,feed_url,enabled,attribution,internal_reading)
     VALUES('wisen-demo','Wisen — Demonstração','https://demo.wisen.invalid/feed',false,'Conteúdo fictício para demonstração de interface',true)
     ON CONFLICT(slug) DO NOTHING`,
  );
  const listed = await app.inject({ url, headers });
  assert.equal(listed.statusCode, 200, listed.body);
  assert.ok(!listed.json().items.some(({ slug }) => slug === "wisen-demo"));
  assert.deepEqual(
    listed.json().items.find(({ id }) => id === source.id),
    source,
  );
  const audit = await pool.query(
    "SELECT action FROM admin_audit WHERE actor_id=$1 AND target_id=$2",
    [adminId, source.id],
  );
  assert.deepEqual(audit.rows, [{ action: "source-create" }]);
  const mutate = (payload) =>
    app.inject({ url: "/api/admin/actions", method: "POST", headers, payload });
  assert.equal((await mutate({ action: "source", id: source.id, enabled: true })).statusCode, 200);
  assert.equal((await mutate({ action: "collect", id: source.id })).statusCode, 200);
  const job = await pool.query("SELECT 1 FROM pgboss.job WHERE data->>'sourceId'=$1", [source.id]);
  assert.equal(job.rowCount, 1);
  assert.equal((await mutate({ action: "source", id: source.id, enabled: false })).statusCode, 200);
});
test("verificação usa token único; geração exige e-mail verificado", async () => {
  const concept = (
    await pool.query(
      "INSERT INTO concepts(name,description) VALUES($1,'Conceito econômico') RETURNING id",
      [`Conceito ${randomUUID()}`],
    )
  ).rows[0];
  const denied = await call("/api/generations", "POST", {
    operation: "concept",
    conceptId: concept.id,
  });
  assert.equal(denied.statusCode, 403);
  const mail = (await pool.query("SELECT * FROM mail_outbox WHERE user_id=$1", [user.id])).rows[0];
  const text = decryptMail(mail.body, config);
  const link = new URL(text.match(/https?:\/\/[^\s]+/)[0]);
  const token = link.searchParams.get("token");
  const attempts = [];
  const send = mailWorker(
    pool,
    { ...config, RESEND_API_KEY: "test", EMAIL_FROM: "wisen@example.test" },
    async (_url, options) => {
      attempts.push(options);
      return attempts.length === 1
        ? new Response(null, { status: 503 })
        : Response.json({ id: "email-verification" });
    },
  );
  await send(mail.id);
  await send(mail.id);
  assert.equal(attempts.length, 2);
  assert.equal(attempts[1].body, attempts[0].body);
  assert.equal(attempts[1].headers["Idempotency-Key"], mail.id);
  const payload = JSON.parse(attempts[1].body);
  assert.equal(payload.text, text);
  assert.equal(payload.html, decryptMail(mail.html_body, config));
  assert.ok(payload.html.includes(`href="${link.href.replaceAll("&", "&amp;")}"`));
  assert.match(payload.html, />Confirmar e-mail<\/a>/);
  assert.match(payload.html, /boas-vindas\.png/);
  const sent = (
    await pool.query("SELECT status,body,html_body FROM mail_outbox WHERE id=$1", [mail.id])
  ).rows[0];
  assert.deepEqual(sent, { status: "sent", body: "", html_body: null });
  const verified = await call("/api/account/verify", "POST", { token });
  assert.equal(verified.statusCode, 200, verified.body);
  assert.equal((await call("/api/account/verify", "POST", { token })).statusCode, 400);
  const task = await call("/api/generations", "POST", {
    operation: "concept",
    conceptId: concept.id,
  });
  assert.equal(task.statusCode, 202, task.body);
  await generationWorker(pool, { ...config, AI_BACKGROUND_GENERATION_ENABLED: true }, async () => ({
    data: { text: "Explicação de economia.", concepts: [] },
    usage: { input_tokens: 300, output_tokens: 40 },
  }))(task.json().id);
  const result = await call(`/api/generations/${task.json().id}`);
  assert.equal(result.json().status, "completed", result.body);
  const other = await app.inject({ url: `/api/generations/${task.json().id}` });
  assert.equal(other.statusCode, 401);
  const unavailable = await buildApp({
    pool,
    boss: {
      send: async () => {
        throw new Error("Fila indisponível");
      },
    },
    config,
    logger: false,
  });
  try {
    const registered = await unavailable.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: "10.80.0.55",
      payload: {
        name: "Conta recuperável",
        email: `queue-failure-${randomUUID()}@example.test`,
        password: "senha-recuperavel-123",
      },
    });
    assert.equal(registered.statusCode, 201, registered.body);
    assert.ok(registered.headers["set-cookie"]);
  } finally {
    await unavailable.close();
  }
});
test("reservas concorrentes não ultrapassam teto e consumo desconhecido permanece reservado", async () => {
  const budget = budgetService(pool, { ...config, AI_MONTHLY_LIMIT_BRL: 1 });
  const ids = [];
  for (let n = 0; n < 12; n++)
    ids.push(
      (
        await pool.query(
          "INSERT INTO generation_tasks(user_id,operation,cache_key,input) VALUES($1,'concept',$2,'{}') RETURNING *",
          [user.id, randomUUID()],
        )
      ).rows[0],
    );
  const attempts = await Promise.allSettled(
    ids.map((task) => budget.reserve(task, 100000, 100000)),
  );
  const successful = attempts.filter((r) => r.status === "fulfilled");
  assert.ok(successful.length > 0);
  assert.ok(successful.length < 12);
  const summary = await budget.summary();
  assert.ok(summary.committed <= summary.limit);
  const charge = successful[0].value;
  await budget.settle(charge.id, null);
  const unknown = (await pool.query("SELECT * FROM generation_charges WHERE id=$1", [charge.id]))
    .rows[0];
  assert.equal(unknown.status, "unknown");
  await budget.settle(charge.id, { input_tokens: 100, output_tokens: 20 });
  await budget.settle(charge.id, { input_tokens: 100, output_tokens: 20 });
  assert.ok((await budget.summary()).committed >= 0);
  // Free known unbilled reservations so subsequent scenarios are independent.
  for (const result of successful.slice(1)) await budget.settle(result.value.id, null, true);
});
test("revisões de hoje mostram somente pendências da conta até o fim do dia", async () => {
  const concepts = (
    await pool.query(
      "INSERT INTO concepts(name) SELECT $1 || ' ' || n FROM generate_series(1,6) n RETURNING id,name",
      [`Revisão diária ${randomUUID()}`],
    )
  ).rows;
  await pool.query(
    `INSERT INTO reviews(user_id,concept_id,due_at,completed_at,format,question)
     SELECT $1, concept_id,
       (((now() AT TIME ZONE 'America/Sao_Paulo')::date + day_offset)::timestamp
         AT TIME ZONE 'America/Sao_Paulo'),
       CASE WHEN position=6 THEN now() END,'recall','{}'::jsonb
     FROM unnest($2::uuid[], ARRAY[-3,-2,-1,0,1,0]) WITH ORDINALITY
       AS due(concept_id,day_offset,position)`,
    [user.id, concepts.map(({ id }) => id)],
  );

  const url = "/api/reviews/today";
  const response = await call(url);
  assert.equal(response.statusCode, 200, response.body);
  const today = response.json();
  assert.deepEqual(
    { ...today, items: today.items.map(({ id, ...item }) => item) },
    {
      total: 4,
      items: concepts.slice(0, 3).map(({ id, name }) => ({ concept_id: id, name, overdue: true })),
    },
  );
  const scheduled = await call(`/api/reviews?today=true&id=${today.items[0].id}`);
  assert.equal(scheduled.statusCode, 200, scheduled.body);
  assert.deepEqual(
    scheduled.json().items.map(({ id }) => id),
    [today.items[0].id],
  );
  assert.equal((await app.inject({ url })).statusCode, 401);

  const other = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: "10.80.0.3",
    payload: {
      name: "Outra conta",
      email: `reviews-${randomUUID()}@example.test`,
      password: "senha-muito-segura",
    },
  });
  assert.equal(other.statusCode, 201, other.body);
  const otherReviews = await app.inject({
    url,
    headers: { cookie: other.headers["set-cookie"].split(";")[0] },
  });
  assert.equal(otherReviews.statusCode, 200, otherReviews.body);
  assert.deepEqual(otherReviews.json(), { total: 0, items: [] });
  const otherScheduled = await app.inject({
    url: `/api/reviews?today=true&id=${today.items[0].id}`,
    headers: { cookie: other.headers["set-cookie"].split(";")[0] },
  });
  assert.deepEqual(otherScheduled.json(), { items: [] });
});
test("questões não expõem gabarito; respostas são idempotentes e salvos persistem", async () => {
  const name = `Juros ${randomUUID()}`;
  const c = (await pool.query("INSERT INTO concepts(name) VALUES($1) RETURNING id", [name]))
    .rows[0];
  const catalogUrl = `/api/concepts?q=${encodeURIComponent(name)}`;
  const unassessed = await call(catalogUrl);
  assert.equal(unassessed.statusCode, 200, unassessed.body);
  assert.equal(unassessed.json().items[0].mastery_score, null);
  assert.equal(unassessed.json().items[0].last_review, null);
  const _q = (
    await pool.query(
      "INSERT INTO question_bank(concept_id,prompt,options,correct_index,explanation,rubric) VALUES($1,'O que são juros?','[\"Custo do crédito\",\"Imposto\",\"Salário\",\"Câmbio\"]',0,'Juros representam o custo do crédito.','Mencionar custo do crédito') RETURNING id",
      [c.id],
    )
  ).rows[0];
  await call("/api/interactions", "POST", {
    conceptId: c.id,
    type: "gap",
    requestId: randomUUID(),
  });
  const list = await call("/api/reviews");
  assert.equal(list.statusCode, 200, list.body);
  const review = list.json().items.find((r) => r.concept_id === c.id);
  assert.ok(review);
  assert.equal(review.question.correct_index, undefined);
  assert.equal(review.question.rubric, undefined);
  const { taskService } = await import("../../backend/src/modules/generation/tasks.js");
  const pendingTasks = taskService(pool, boss, config);
  const grade = await pendingTasks.create(user.id, {
    operation: "grade",
    reviewId: review.id,
    answer: "Juros representam o custo do crédito.",
    requestId: randomUUID(),
  });
  const repeated = await pendingTasks.create(user.id, {
    operation: "grade",
    reviewId: review.id,
    answer: "Juros representam o custo do crédito.",
    requestId: randomUUID(),
  });
  assert.equal(grade.id, repeated.id);
  const body = { reviewId: review.id, answer: 0, requestId: randomUUID() };
  const first = await call("/api/reviews/answer", "POST", body);
  assert.equal(first.statusCode, 200, first.body);
  assert.equal(first.json().correct, true);
  assert.equal((await call("/api/reviews/answer", "POST", body)).json().correct, true);
  const score = (
    await pool.query("SELECT mastery_score FROM user_concepts WHERE user_id=$1 AND concept_id=$2", [
      user.id,
      c.id,
    ])
  ).rows[0].mastery_score;
  assert.equal(score, 0.25);
  const knowledge = await call("/api/knowledge");
  assert.equal(knowledge.statusCode, 200, knowledge.body);
  const overview = knowledge.json();
  assert.equal(overview.items.find((item) => item.id === c.id)?.mastery_score, score);
  assert.equal(overview.evolution.at(-1)?.score, 25);
  assert.ok(overview.activity.some((item) => item.kind === "correct" && item.target_id === c.id));
  const catalog = await call(`${catalogUrl}&status=gap`);
  assert.equal(catalog.statusCode, 200, catalog.body);
  const { items, counts } = catalog.json();
  assert.deepEqual(counts, { total: 1, gap: 1, review: 0, mastered: 0 });
  assert.equal(items[0].id, c.id);
  assert.equal(items[0].mastery_score, score);
  assert.ok(Number.isFinite(Date.parse(items[0].last_review)));
  const detail = await call(`/api/concepts/${c.id}`);
  assert.equal(Date.parse(detail.json().last_review), Date.parse(items[0].last_review));
  const filtered = await call(`${catalogUrl}&status=mastered`);
  assert.deepEqual(filtered.json().items, []);
  assert.equal((await call("/api/saved", "POST", { type: "concept", id: c.id })).statusCode, 200);
  assert.ok((await call("/api/saved")).json().items.some((s) => s.concept_id === c.id));
  assert.equal((await call("/api/admin/overview")).statusCode, 403);
  assert.equal((await call("/api/admin/dashboard")).statusCode, 403);
  assert.equal((await call("/api/feed")).statusCode, 200);
});
test("recuperação invalida sessões e token não pode ser reutilizado", async () => {
  await accountService(pool, boss, config).request(user.id, "reset");
  const mail = (
    await pool.query(
      "SELECT body,html_body FROM mail_outbox WHERE user_id=$1 AND subject LIKE 'Redefina%'",
      [user.id],
    )
  ).rows[0];
  const resetUrl = new URL(decryptMail(mail.body, config).match(/https?:\/\/[^\s]+/)[0]);
  assert.equal(resetUrl.pathname, "/auth");
  assert.equal(resetUrl.searchParams.get("action"), "reset");
  const html = decryptMail(mail.html_body, config);
  assert.ok(html.includes(`href="${resetUrl.href.replaceAll("&", "&amp;")}"`));
  assert.match(html, />Redefinir senha<\/a>/);
  assert.match(html, /30 minutos/);
  const token = resetUrl.searchParams.get("token");
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const stored = (
    await pool.query(
      "SELECT token_hash, expires_at, created_at FROM account_tokens WHERE user_id=$1 AND purpose='reset' AND used_at IS NULL",
      [user.id],
    )
  ).rows[0];
  assert.notEqual(stored.token_hash, token);
  assert.match(stored.token_hash, /^[a-f0-9]{64}$/);
  assert.equal(stored.expires_at - stored.created_at, 30 * 60 * 1000);
  const result = await call("/api/account/reset", "POST", { token, password: "nova-senha-segura" });
  assert.equal(result.statusCode, 200, result.body);
  assert.equal((await call("/api/auth/session")).statusCode, 401);
  assert.equal(
    (await call("/api/account/reset", "POST", { token, password: "outra-senha-segura" }))
      .statusCode,
    400,
  );
});

test("recuperação rejeita token expirado e responde sem revelar contas", async () => {
  const person = (
    await pool.query(
      "INSERT INTO users(name,email,password_hash) VALUES('Recuperação',$1,'unused') RETURNING id,email",
      [`reset-${randomUUID()}@example.test`],
    )
  ).rows[0];
  const accounts = accountService(pool, boss, config);
  await accounts.request(person.id, "reset");
  const mail = (await pool.query("SELECT body FROM mail_outbox WHERE user_id=$1", [person.id]))
    .rows[0];
  const url = new URL(decryptMail(mail.body, config).match(/https?:\/\/[^\s]+/)[0]);
  await pool.query(
    "UPDATE account_tokens SET expires_at=now()-interval '1 second' WHERE user_id=$1",
    [person.id],
  );
  await assert.rejects(
    accounts.consume(url.searchParams.get("token"), "reset", "senha-segura-nova"),
    /Link inválido ou expirado/,
  );
  const existing = await call("/api/account/forgot", "POST", { email: person.email });
  const unknown = await call("/api/account/forgot", "POST", {
    email: `missing-${randomUUID()}@example.test`,
  });
  assert.equal(existing.statusCode, 200);
  assert.equal(unknown.statusCode, 200);
  assert.deepEqual(existing.json(), unknown.json());
  await pool.query("DELETE FROM users WHERE id=$1", [person.id]);
});

test("análise estruturada cria evento, conceitos, relações e proveniência; curadoria persiste", async () => {
  const source = (
    await pool.query(
      "INSERT INTO sources(slug,name,feed_url,internal_reading) VALUES($1,'Fonte análise',$2,true) RETURNING id",
      [`analysis-${randomUUID()}`, `https://example.test/${randomUUID()}`],
    )
  ).rows[0];
  const article = (
    await pool.query(
      "INSERT INTO articles(source_id,url,title,content,processing_status,published_at) VALUES($1,$2,'Decisão de juros','A taxa Selic influencia os juros.','processed',now()) RETURNING id",
      [source.id, `https://example.test/${randomUUID()}`],
    )
  ).rows[0];
  const { taskService } = await import("../../backend/src/modules/generation/tasks.js");
  const tasks = taskService(pool, boss, config);
  const task = await tasks.create(null, { operation: "analysis", articleId: article.id });
  const name = `Selic ${randomUUID()}`,
    prerequisite = `Juros ${randomUUID()}`;
  await generationWorker(pool, { ...config, AI_BACKGROUND_GENERATION_ENABLED: true }, async () => ({
    data: {
      title: "Decisão de juros",
      summary: "A taxa Selic influencia os juros.",
      event_id: null,
      topics: ["Juros"],
      concepts: [
        { name, description: "Taxa básica de juros.", alias_of: null, aliases: [] },
        { name: prerequisite, description: "Custo do crédito.", alias_of: null, aliases: [] },
      ],
      entities: [
        {
          name: "Banco Central de teste",
          type: "institution",
          description: "Autoridade monetária.",
        },
      ],
      relations: [
        {
          from: name,
          to: prerequisite,
          relation: "REQUIRES",
          evidence: "A taxa Selic influencia os juros.",
        },
      ],
    },
    usage: { input_tokens: 800, output_tokens: 300 },
  }))(task.id);
  const completed = (await pool.query("SELECT * FROM generation_tasks WHERE id=$1", [task.id]))
    .rows[0];
  assert.equal(completed.status, "completed", completed.error);
  const event = (
    await pool.query("SELECT event_id FROM event_articles WHERE article_id=$1", [article.id])
  ).rows[0];
  assert.ok(event);
  assert.equal(
    Number(
      (await pool.query("SELECT count(*) FROM event_concepts WHERE event_id=$1", [event.event_id]))
        .rows[0].count,
    ),
    2,
  );
  assert.ok(
    (
      await pool.query(
        "SELECT 1 FROM concept_relations WHERE source_id=$1 AND relation='REQUIRES'",
        [article.id],
      )
    ).rowCount,
  );
  const canonical = (await pool.query("SELECT id,description FROM concepts WHERE name=$1", [name]))
    .rows[0];
  const secondArticle = (
    await pool.query(
      "INSERT INTO articles(source_id,url,title,content,processing_status) VALUES($1,$2,'Outra notícia sobre juros','Outro contexto para juros.','processed') RETURNING id",
      [source.id, `https://example.test/${randomUUID()}`],
    )
  ).rows[0];
  const secondTask = await tasks.create(null, {
    operation: "analysis",
    articleId: secondArticle.id,
  });
  await generationWorker(
    pool,
    { ...config, AI_BACKGROUND_GENERATION_ENABLED: true },
    async (_, input) => {
      assert.ok(
        input.context.knownConcepts.some(
          (candidate) => candidate.id === canonical.id && candidate.has_definition,
        ),
      );
      return {
        data: {
          title: "Outra notícia sobre juros",
          summary: "O mesmo conceito em outro contexto.",
          event_id: null,
          topics: ["Juros"],
          concepts: [
            { name, description: "", alias_of: canonical.id, aliases: [] },
            {
              name: prerequisite,
              description: "Texto duplicado da segunda análise.",
              alias_of: null,
              aliases: [],
            },
          ],
          entities: [],
          relations: [],
        },
        usage: { input_tokens: 800, output_tokens: 300 },
      };
    },
  )(secondTask.id);
  const reused = (
    await pool.query(
      "SELECT c.id,c.description FROM article_concepts ac JOIN concepts c ON c.id=ac.concept_id WHERE ac.article_id=$1 ORDER BY c.name",
      [secondArticle.id],
    )
  ).rows;
  assert.equal(reused.length, 2);
  assert.deepEqual(
    reused.find(({ id }) => id === canonical.id),
    canonical,
  );
  assert.ok(reused.some(({ description }) => description === "Custo do crédito."));
  for (const remoteAddress of ["10.80.0.27", "10.80.0.28"]) {
    const readerAccount = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress,
      payload: {
        name: "Leitor de conceitos",
        email: `concept-reader-${randomUUID()}@example.test`,
        password: "senha-muito-segura",
      },
    });
    assert.equal(readerAccount.statusCode, 201, readerAccount.body);
    const detail = await app.inject({
      url: `/api/concepts/${canonical.id}`,
      headers: { cookie: readerAccount.headers["set-cookie"].split(";")[0] },
    });
    assert.equal(detail.statusCode, 200, detail.body);
    assert.equal(detail.json().description, canonical.description);
  }
  assert.equal(
    (await pool.query("SELECT 1 FROM generation_tasks WHERE concept_id=$1", [canonical.id]))
      .rowCount,
    0,
  );
  // Authenticate a dedicated administrator rather than granting permissions via request data.
  const registered = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: "10.80.0.25",
    payload: {
      name: "Administrador",
      email: `admin-${randomUUID()}@example.test`,
      password: "senha-de-admin-123",
    },
  });
  const admin = registered.json().user;
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
  const adminCookie = registered.headers["set-cookie"].split(";")[0];
  const change = await app.inject({
    method: "POST",
    url: "/api/admin/actions",
    headers: { cookie: adminCookie },
    payload: {
      action: "event",
      id: event.event_id,
      title: "Título revisado",
      summary: "Resumo revisado pelo administrador.",
    },
  });
  assert.equal(change.statusCode, 200, change.body);
  const updated = (await pool.query("SELECT * FROM events WHERE id=$1", [event.event_id])).rows[0];
  assert.equal(updated.curated, true);
  assert.equal(updated.title, "Título revisado");
  const reader = (
    await pool.query("INSERT INTO users(name,email) VALUES('Leitor do painel',$1) RETURNING id", [
      `dashboard-${randomUUID()}@example.test`,
    ])
  ).rows[0];
  await pool.query(
    "INSERT INTO feed_progress(user_id,event_id,seconds,fingerprint) VALUES($1,$2,60,'dashboard-test')",
    [reader.id, event.event_id],
  );
  const dashboard = await app.inject({
    url: "/api/admin/dashboard",
    headers: { cookie: adminCookie },
  });
  assert.equal(dashboard.statusCode, 200, dashboard.body);
  const stats = dashboard.json();
  assert.equal(stats.months.length, 6);
  assert.ok(stats.metrics.new_users > 0);
  assert.ok(Number(stats.totalReads) > 0);
  assert.ok(stats.contents.some(({ id, views }) => id === event.event_id && views > 0));
  const curation = () =>
    app.inject({ url: "/api/admin/curation", headers: { cookie: adminCookie } });
  const mutate = (payload) =>
    app.inject({
      method: "POST",
      url: "/api/admin/actions",
      headers: { cookie: adminCookie },
      payload,
    });
  assert.equal((await app.inject({ url: "/api/admin/curation" })).statusCode, 401);
  let queue = await curation();
  assert.equal(queue.statusCode, 200, queue.body);
  assert.ok(
    queue
      .json()
      .events.find((item) => item.id === event.event_id)
      .articles.some((item) => item.id === article.id),
  );
  const target = (
    await pool.query(
      "INSERT INTO events(title,summary,status,curated) VALUES('Agrupamento de teste','Resumo de teste','processed',false) RETURNING id,version",
    )
  ).rows[0];
  assert.equal((await mutate({ action: "confirm-event", id: target.id })).statusCode, 409);
  assert.equal(
    (
      await mutate({
        action: "event",
        id: target.id,
        title: "Sem artigos",
        summary: "Resumo",
        reviewed: true,
      })
    ).statusCode,
    409,
  );
  const detached = await mutate({ action: "unassign", id: article.id });
  assert.equal(detached.statusCode, 200, detached.body);
  queue = await curation();
  assert.ok(queue.json().unassociated.some((item) => item.id === article.id));
  assert.equal(queue.json().events.find((item) => item.id === event.event_id).curated, false);
  assert.equal(queue.json().events.find((item) => item.id === target.id).version, target.version);
  const moved = await mutate({ action: "move", id: article.id, targetId: event.event_id });
  assert.equal(moved.statusCode, 200, moved.body);
  queue = await curation();
  assert.ok(!queue.json().unassociated.some((item) => item.id === article.id));
  assert.equal(
    queue
      .json()
      .events.find((item) => item.id === event.event_id)
      .articles.filter((item) => item.id === article.id).length,
    1,
  );
  await pool.query("UPDATE events SET topics=ARRAY['Juros','Política'] WHERE id=$1", [
    event.event_id,
  ]);
  const edited = await mutate({
    action: "event",
    id: event.event_id,
    title: "Título conferido",
    summary: "Resumo conferido.",
    category: "Economia",
    reviewed: false,
  });
  assert.equal(edited.statusCode, 200, edited.body);
  const pending = (
    await pool.query("SELECT curated,topics FROM events WHERE id=$1", [event.event_id])
  ).rows[0];
  assert.equal(pending.curated, false);
  assert.deepEqual(pending.topics, ["Economia", "Política"]);
  const approved = await mutate({ action: "confirm-event", id: event.event_id });
  assert.equal(approved.statusCode, 200, approved.body);
  assert.equal(
    (await curation()).json().events.find((item) => item.id === event.event_id).curated,
    true,
  );
  const merged = await mutate({ action: "merge", id: event.event_id, targetId: target.id });
  assert.equal(merged.statusCode, 200, merged.body);
  queue = await curation();
  assert.ok(!queue.json().events.some((item) => item.id === event.event_id));
  const combined = queue.json().events.find((item) => item.id === target.id);
  assert.equal(combined.curated, false);
  assert.ok(combined.articles.some((item) => item.id === article.id));

  const exported = await app.inject({
    url: "/api/admin/export/results?dataset=generation",
    headers: { cookie: adminCookie },
  });
  assert.equal(exported.statusCode, 200, exported.body);
  assert.ok(exported.body.includes("latency_ms"));
  assert.ok(!exported.body.includes(admin.email));
});

test("interrupção real do processo conserva reserva e impede cobrança duplicada", async () => {
  const { spawn } = await import("node:child_process");
  const task = (
    await pool.query(
      "INSERT INTO generation_tasks(user_id,operation,cache_key,input) VALUES($1,'concept',$2,'{}') RETURNING *",
      [user.id, randomUUID()],
    )
  ).rows[0];
  const script = `import {createPool} from './backend/src/database/index.js';import {configuration} from './backend/src/shared.js';import {generationWorker} from './ai/src/generation.js';const config=configuration({...process.env,DATABASE_URL:process.env.TEST_DATABASE_URL,OPENAI_API_KEY:'fake-key-not-sent'});const pool=createPool(config.DATABASE_URL);setInterval(()=>{},1000);await generationWorker(pool,config,async()=>{process.send({started:true});await new Promise(()=>{});})(process.env.TEST_TASK_ID);`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], {
    env: { ...process.env, TEST_TASK_ID: task.id, AI_MONTHLY_LIMIT_BRL: "1" },
    stdio: ["ignore", "ignore", "pipe", "ipc"],
  });
  let errors = "";
  child.stderr.on("data", (v) => {
    errors += v.toString();
  });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`Worker não iniciou inferência: ${errors}`)),
        10000,
      );
      child.once("message", () => {
        clearTimeout(timer);
        resolve();
      });
      child.once("exit", () => {
        clearTimeout(timer);
        reject(new Error(`Worker encerrou: ${errors}`));
      });
    });
    const exited = new Promise((resolve) => child.once("exit", resolve));
    child.kill("SIGKILL");
    await exited;
    const reserved = (
      await pool.query("SELECT * FROM generation_charges WHERE task_id=$1 AND status='reserved'", [
        task.id,
      ])
    ).rows[0];
    assert.ok(reserved);
    await generationWorker(pool, { ...config, AI_BACKGROUND_GENERATION_ENABLED: true }, () =>
      assert.fail("Consumo desconhecido não pode repetir chamada"),
    )(task.id);
    const paused = (await pool.query("SELECT status FROM generation_tasks WHERE id=$1", [task.id]))
      .rows[0];
    assert.equal(paused.status, "paused");
    await budgetService(pool, config).settle(reserved.id, { input_tokens: 0, output_tokens: 0 });
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
  }
});

test("exclusão remove histórico pessoal e sessão sem apagar custos agregados", async () => {
  const registered = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    remoteAddress: "10.80.0.26",
    payload: {
      name: "Excluir",
      email: `delete-${randomUUID()}@example.test`,
      password: "senha-de-exclusao",
    },
  });
  assert.equal(registered.statusCode, 201, registered.body);
  const account = registered.json().user;
  const accountCookie = registered.headers["set-cookie"].split(";")[0];
  const denied = await app.inject({
    method: "DELETE",
    url: "/api/account",
    headers: { cookie: accountCookie },
    payload: { confirmation: "não" },
  });
  assert.equal(denied.statusCode, 400);
  const deleted = await app.inject({
    method: "DELETE",
    url: "/api/account",
    headers: { cookie: accountCookie },
    payload: { confirmation: "EXCLUIR" },
  });
  assert.equal(deleted.statusCode, 200, deleted.body);
  assert.equal((await pool.query("SELECT 1 FROM users WHERE id=$1", [account.id])).rowCount, 0);
  assert.equal(
    (await pool.query("SELECT 1 FROM mail_outbox WHERE user_id=$1", [account.id])).rowCount,
    0,
  );
  assert.equal(
    (await app.inject({ url: "/api/auth/session", headers: { cookie: accountCookie } })).statusCode,
    401,
  );
});
