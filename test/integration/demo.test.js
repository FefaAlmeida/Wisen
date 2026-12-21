import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { generationWorker } from "../../ai/src/generation.js";
import { scheduleWork } from "../../ai/src/scheduler.js";
import { buildApp } from "../../backend/src/app.js";
import { seedDemo } from "../../backend/src/database/demo.js";
import { createPool } from "../../backend/src/database/index.js";
import { taskService } from "../../backend/src/modules/generation/tasks.js";
import { platformRead } from "../../backend/src/modules/platform/read.js";
import { createQueue } from "../../backend/src/queue/index.js";
import { configuration } from "../../backend/src/shared.js";

const pool = createPool(process.env.TEST_DATABASE_URL);
const config = configuration({
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  NODE_ENV: "test",
  AI_PROVIDER: "mock",
  AI_MONTHLY_LIMIT_BRL: "0",
  OPERATIONS_TOKEN: process.env.TEST_OPERATIONS_TOKEN,
});
let boss, app, user, cookie;
before(async () => {
  boss = await createQueue(config.DATABASE_URL);
  user = await seedDemo(pool, config);
  app = await buildApp({ pool, boss, config, logger: false });
  await app.ready();
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { email: user.email, password: "ClienteWisen@123" },
    remoteAddress: "10.82.0.1",
  });
  assert.equal(response.statusCode, 200, response.body);
  cookie = response.headers["set-cookie"].split(";")[0];
});
after(async () => {
  await app?.close();
  await boss?.stop();
  await pool.end();
});
const call = (url, method = "GET", payload) =>
  app.inject({ url, method, payload, headers: { cookie }, remoteAddress: "10.82.0.2" });

test("gestão de usuários exclui a conta criada pelo seed de demonstração", async () => {
  const registered = await app.inject({
    url: "/api/auth/register",
    method: "POST",
    payload: { email: `admin-${randomUUID()}@example.test`, password: "senha-de-teste-segura" },
  });
  assert.equal(registered.statusCode, 201, registered.body);
  const { id } = registered.json().user;
  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [id]);
  const headers = { cookie: registered.headers["set-cookie"].split(";")[0] };
  const response = await app.inject({ url: "/api/admin/users", headers });
  assert.equal(response.statusCode, 200, response.body);
  const { items } = response.json();
  assert.ok(items.some((account) => account.id === id));
  assert.ok(!items.some((account) => account.id === user.id));
  const dashboard = await app.inject({ url: "/api/admin/dashboard", headers });
  assert.equal(dashboard.statusCode, 200, dashboard.body);
  assert.ok(!dashboard.json().activity.some((entry) => entry.id === user.id));
  const action = await app.inject({
    url: "/api/admin/actions",
    method: "POST",
    headers,
    payload: { action: "user", id: user.id, active: false },
  });
  assert.equal(action.statusCode, 404);
});

test("demonstração preserva o progresso e lista somente os itens salvos pela API", async () => {
  const again = await seedDemo(pool, config);
  assert.equal(again.id, user.id);
  const read = platformRead(pool);
  const feed = await read.feed(user.id, { q: "Demonstração" });
  assert.equal(feed.filter((e) => e.title.startsWith("[Demonstração]")).length, 6);
  assert.ok((await read.feed(user.id, { topic: "Inflação" })).length);
  assert.equal((await read.reviews(user.id, { mock: true })).length, 6);
  assert.deepEqual((await call("/api/saved")).json().items, []);
  const knowledge = await call("/api/knowledge");
  assert.equal(knowledge.statusCode, 200, knowledge.body);
  assert.equal(new Set(knowledge.json().items.map((c) => c.status)).size, 3);
  const review = (await read.reviews(user.id, { mock: true }))[0];
  const eventId = feed[0].id;
  const saved = await call("/api/saved", "POST", { type: "event", id: eventId });
  assert.equal(saved.statusCode, 200, saved.body);
  await pool.query("UPDATE reviews SET completed_at=now() WHERE id=$1", [review.id]);
  await seedDemo(pool, config);
  assert.equal((await read.reviews(user.id, { mock: true })).length, 5);
  const { items } = (await call("/api/saved")).json();
  assert.deepEqual(
    items.map((item) => item.event_id),
    [eventId],
  );
  const removed = await call(`/api/saved/${items[0].id}`, "DELETE");
  assert.equal(removed.statusCode, 200, removed.body);
  await seedDemo(pool, config);
  assert.deepEqual((await call("/api/saved")).json().items, []);
});

test("cliente sem e-mail confirmado gera explicação, trecho, questões e correção sem cobranças", async () => {
  const read = platformRead(pool);
  const event = (await read.feed(user.id, { q: "Demonstração" }))[0];
  const context = await read.event(user.id, event.id);
  const article = await read.article(context.articles[0].id);
  const review = (await read.reviews(user.id, { mock: true }))[0];
  const worker = generationWorker(pool, { ...config, AI_BACKGROUND_GENERATION_ENABLED: true });
  for (const payload of [
    { operation: "explanation", eventId: event.id },
    { operation: "deepen", eventId: event.id },
    { operation: "concept", conceptId: context.concepts[0].id },
    { operation: "passage", articleId: article.id, passage: article.content.slice(0, 60) },
    {
      operation: "grade",
      reviewId: review.id,
      answer: "Exemplo de resposta",
      requestId: randomUUID(),
    },
  ]) {
    const response = await call("/api/generations", "POST", payload);
    assert.equal(response.statusCode, 202, response.body);
    await worker(response.json().id);
    const completed = await call(`/api/generations/${response.json().id}`);
    assert.equal(completed.json().status, "completed", completed.body);
    assert.equal(completed.json().result.mock, true);
  }
  const tasks = taskService(pool, boss, config);
  const questions = await tasks.create(null, {
    operation: "questions",
    conceptId: context.concepts[0].id,
  });
  await worker(questions.id);
  assert.equal(
    (await pool.query("SELECT status FROM generation_tasks WHERE id=$1", [questions.id])).rows[0]
      .status,
    "completed",
  );
  assert.equal(
    Number(
      (await pool.query("SELECT count(*) FROM generation_charges WHERE user_id=$1", [user.id]))
        .rows[0].count,
    ),
    0,
  );
  assert.equal((await call("/api/account/status")).json().aiProvider, "mock");
  // Changing providers must not reuse a completed mock response.
  const live = taskService(pool, boss, {
    ...config,
    AI_PROVIDER: "openai",
    OPENAI_API_KEY: "not-sent",
  });
  const next = await live.create(user.id, { operation: "explanation", eventId: event.id });
  assert.equal(next.status, "pending");
});

test("perguntas solicitadas pelo leitor alimentam o catálogo e agendam sua lacuna", async () => {
  const conceptId = (
    await pool.query(
      "INSERT INTO concepts(name,description) VALUES($1,'Definição para praticar') RETURNING id",
      [`Conceito ${randomUUID()}`],
    )
  ).rows[0].id;
  const gap = await call("/api/interactions", "POST", {
    conceptId,
    type: "gap",
    requestId: randomUUID(),
  });
  assert.equal(gap.statusCode, 200, gap.body);
  const requested = await call("/api/generations", "POST", { operation: "questions", conceptId });
  assert.equal(requested.statusCode, 202, requested.body);
  const { id } = requested.json();
  await generationWorker(pool, { ...config, AI_BACKGROUND_GENERATION_ENABLED: false })(id);
  const generated = await call(`/api/generations/${id}`);
  assert.equal(generated.json().status, "completed", generated.body);
  const detail = await call(`/api/concepts/${conceptId}`);
  assert.equal(detail.json().has_review_questions, true, detail.body);
  const { items } = (await call("/api/reviews")).json();
  assert.ok(items.some((item) => item.concept_id === conceptId));
  const session = await call("/api/reviews/sessions", "POST", {
    conceptIds: [conceptId],
    format: "quiz",
    requestId: randomUUID(),
  });
  assert.equal(session.statusCode, 200, session.body);
  assert.ok(session.json().items.length);
});

test("seed não roda em produção e não cria mock no modo OpenAI", async () => {
  await assert.rejects(seedDemo(null, { ...config, NODE_ENV: "production" }), /exclusivo/);
  assert.equal(await seedDemo(null, { ...config, AI_PROVIDER: "openai" }), null);
});

test("ao ativar OpenAI, o agendador reprocessa análise mock e ignora artigos fictícios", async () => {
  const source = (
    await pool.query(
      "INSERT INTO sources(slug,name,feed_url,enabled,internal_reading) VALUES($1,'Fonte de teste',$2,false,true) RETURNING id",
      [`demo-switch-${randomUUID()}`, `https://example.test/${randomUUID()}`],
    )
  ).rows[0];
  const article = (
    await pool.query(
      "INSERT INTO articles(source_id,url,title,content,processing_status,created_at) VALUES($1,$2,'Inflação no teste','Texto de teste sobre inflação.','processed','2000-01-01') RETURNING id",
      [source.id, `https://example.test/${randomUUID()}`],
    )
  ).rows[0];
  const tasks = taskService(pool, boss, config);
  const analysis = await tasks.create(null, { operation: "analysis", articleId: article.id });
  await generationWorker(pool, { ...config, AI_BACKGROUND_GENERATION_ENABLED: true })(analysis.id);
  assert.equal(
    (await pool.query("SELECT status FROM generation_tasks WHERE id=$1", [analysis.id])).rows[0]
      .status,
    "completed",
  );
  const scheduled = [];
  await scheduleWork(
    pool,
    boss,
    {
      ...config,
      AI_BACKGROUND_GENERATION_ENABLED: true,
      AI_PROVIDER: "openai",
      OPENAI_API_KEY: "not-sent",
    },
    { create: async (_user, input) => scheduled.push(input) },
  );
  assert.ok(scheduled.some((t) => t.articleId === article.id));
  const demoArticles = (
    await pool.query(
      "SELECT a.id FROM articles a JOIN sources s ON s.id=a.source_id WHERE s.slug='wisen-demo'",
    )
  ).rows;
  assert.ok(!scheduled.some((t) => demoArticles.some((a) => a.id === t.articleId)));
});

test("disabled background never creates tasks or calls provider for queued analysis", async () => {
  const scheduled = [];
  for (let i = 0; i < 2; i++)
    await scheduleWork(
      pool,
      boss,
      { ...config, AI_BACKGROUND_GENERATION_ENABLED: false },
      { create: async (...args) => scheduled.push(args) },
    );
  assert.equal(scheduled.length, 0);
  const task = (
    await pool.query(
      "INSERT INTO generation_tasks(operation,cache_key,input) VALUES('analysis',$1,jsonb_build_object('provider','mock')) RETURNING id",
      [randomUUID()],
    )
  ).rows[0];
  await generationWorker(pool, { ...config, AI_BACKGROUND_GENERATION_ENABLED: false }, () =>
    assert.fail("no paid call"),
  )(task.id);
  const result = (
    await pool.query("SELECT status,error FROM generation_tasks WHERE id=$1", [task.id])
  ).rows[0];
  assert.equal(result.status, "paused");
  assert.equal(result.error, "BACKGROUND_DISABLED");
  assert.equal(
    (await pool.query("SELECT * FROM generation_charges WHERE task_id=$1", [task.id])).rowCount,
    0,
  );
});
