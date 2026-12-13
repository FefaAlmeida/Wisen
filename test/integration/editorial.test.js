import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { generationWorker } from "../../ai/src/generation.js";
import { buildApp } from "../../backend/src/app.js";
import { createPool } from "../../backend/src/database/index.js";
import { createQueue } from "../../backend/src/queue/index.js";
import { configuration } from "../../backend/src/shared.js";

test("as matérias simuladas exigem fontes selecionadas, revisão e publicação pelo admin", async (t) => {
  const config = configuration({
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    OPERATIONS_TOKEN: process.env.TEST_OPERATIONS_TOKEN,
    NODE_ENV: "test",
    AI_PROVIDER: "mock",
  });
  const pool = createPool(config.DATABASE_URL);
  const boss = await createQueue(config.DATABASE_URL);
  const app = await buildApp({ pool, boss, config, logger: false });
  t.after(async () => {
    await app.close();
    await boss.stop();
    await pool.end();
  });
  async function account(address, role) {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      remoteAddress: address,
      payload: {
        name: "Teste Editorial",
        email: `${randomUUID()}@example.test`,
        password: "senha-editorial-de-teste",
      },
    });
    assert.equal(response.statusCode, 201, response.body);
    if (role === "admin")
      await pool.query("UPDATE users SET role='admin' WHERE id=$1", [response.json().user.id]);
    const cookie = response.headers["set-cookie"].split(";")[0];
    return (url, payload) =>
      app.inject({
        url,
        method: payload ? "POST" : "GET",
        payload,
        headers: { cookie },
        remoteAddress: address,
      });
  }
  const admin = await account("10.90.0.1", "admin");
  const reader = await account("10.90.0.2", "user");
  const event = (
    await pool.query(
      "INSERT INTO events(title,summary,status) VALUES('Evento editorial','Chamada antiga','pending_enrichment') RETURNING id",
    )
  ).rows[0];
  const articles = await Promise.all(
    ["A", "B"].map(async (publisher) => {
      const source = (
        await pool.query("INSERT INTO sources(slug,name,feed_url) VALUES($1,$2,$3) RETURNING id", [
          randomUUID(),
          `Veículo ${publisher}`,
          `https://example.test/feed/${randomUUID()}`,
        ])
      ).rows[0];
      const url = `https://example.test/artigo/${randomUUID()}`;
      const article = (
        await pool.query(
          "INSERT INTO articles(source_id,url,title,content) VALUES($1,$2,$3,$4) RETURNING id",
          [source.id, url, `Artigo ${publisher}`, `Evidência da publicação ${publisher}.`],
        )
      ).rows[0];
      await pool.query("INSERT INTO event_articles(event_id,article_id) VALUES($1,$2)", [
        event.id,
        article.id,
      ]);
      return url;
    }),
  );
  const route = `/api/admin/editorial/${event.id}`;
  const detail = `/api/events/${event.id}`;
  assert.equal((await reader(route)).statusCode, 403);
  assert.equal((await reader(detail)).statusCode, 404);
  assert.ok(!(await reader("/api/feed")).json().items.some(({ id }) => id === event.id));
  const worker = generationWorker(pool, config);
  const discovery = await admin(route, { action: "discover" });
  assert.equal(discovery.statusCode, 200, discovery.body);
  const sourceTask = discovery.json().taskId;
  await worker(sourceTask);
  const sources = (await admin(route)).json().sources.result.sources;
  assert.deepEqual(new Set(sources.map(({ url }) => url)), new Set(articles));
  assert.equal(
    (
      await admin(route, {
        action: "draft",
        taskId: sourceTask,
        urls: ["https://example.test/unknown"],
      })
    ).statusCode,
    409,
  );
  const request = await admin(route, { action: "draft", taskId: sourceTask, urls: [articles[0]] });
  assert.equal(request.statusCode, 200, request.body);
  const draftTask = request.json().taskId;
  assert.equal((await admin(route, { action: "publish", taskId: draftTask })).statusCode, 409);
  await worker(draftTask);
  const draft = (await admin(route)).json().draft.result;
  assert.ok(draft.paragraphs.length >= 2);
  assert.equal((await reader(detail)).statusCode, 404);
  const publication = await admin(route, { action: "publish", taskId: draftTask });
  assert.equal(publication.statusCode, 200, publication.body);
  assert.deepEqual(publication.json().event, {
    id: event.id,
    title: draft.title,
    summary: draft.description,
    version: 2,
  });
  const published = (await reader(detail)).json();
  assert.deepEqual(published.news.paragraphs, draft.paragraphs);
  assert.deepEqual(
    published.news.sources.map(({ url }) => url),
    [articles[0]],
  );
  assert.equal(published.news.simulated, true);
  assert.ok(
    (await reader("/api/feed?order=recent")).json().items.some(({ id }) => id === event.id),
  );
});
