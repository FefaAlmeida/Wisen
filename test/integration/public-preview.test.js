import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { buildApp } from "../../backend/src/app.js";
import { createPool } from "../../backend/src/database/index.js";
import { createQueue } from "../../backend/src/queue/index.js";
import { configuration } from "../../backend/src/shared.js";

test("a demonstração só lista conteúdo revisado e a prévia integral exige administrador", async (t) => {
  const config = configuration({
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    OPERATIONS_TOKEN: process.env.TEST_OPERATIONS_TOKEN,
    NODE_ENV: "test",
  });
  const pool = createPool(config.DATABASE_URL);
  const boss = await createQueue(config.DATABASE_URL);
  const app = await buildApp({ pool, boss, config, logger: false });
  t.after(async () => {
    await app.close();
    await boss.stop();
    await pool.end();
  });

  const tag = randomUUID();
  const {
    rows: [source],
  } = await pool.query(
    "INSERT INTO sources(slug,name,feed_url,enabled) VALUES($1,'Fonte editorial',$2,false) RETURNING id",
    [tag, `https://source.example.test/${tag}/rss`],
  );
  const {
    rows: [article],
  } = await pool.query(
    "INSERT INTO articles(source_id,url,title,content) VALUES($1,$2,'Artigo','Texto importado') RETURNING id",
    [source.id, `https://source.example.test/${tag}/article`],
  );
  const {
    rows: [event],
  } = await pool.query(
    "INSERT INTO events(title,summary,status,curated) VALUES($1,'Texto editorial','processed',true) RETURNING id",
    [tag],
  );
  await pool.query("INSERT INTO event_articles(article_id,event_id) VALUES($1,$2)", [
    article.id,
    event.id,
  ]);
  const { rows: conceptsForEvent } = await pool.query(
    "INSERT INTO concepts(name,description,curated) VALUES($1,'Definição editorial',true),($2,'Conteúdo em revisão',false) RETURNING id,name",
    [tag, `${tag} privado`],
  );
  for (const concept of conceptsForEvent) {
    await pool.query(
      "INSERT INTO event_concepts(event_id,concept_id,source_type,source_id,method,confidence) VALUES($1,$2,'article',$3,'fixture',1)",
      [event.id, concept.id, article.id],
    );
  }
  const eventUrl = `/api/public-preview/news?id=${event.id}`;
  const news = await app.inject(eventUrl);
  assert.equal(news.statusCode, 200, news.body);
  assert.deepEqual(news.json().items[0], {
    id: event.id,
    title: tag,
    summary: "Texto editorial",
    date: null,
    topics: [],
    source_count: 1,
    sources: [{ name: "Fonte editorial", url: `https://source.example.test/${tag}/article` }],
    concepts: [{ id: conceptsForEvent.find(({ name }) => name === tag).id, title: tag }],
  });
  const concepts = await app.inject(`/api/public-preview/concepts?q=${tag}`);
  assert.deepEqual(
    concepts.json().items.map(({ title }) => title),
    [tag],
  );
  await pool.query("UPDATE events SET news=jsonb_build_object('simulated',true) WHERE id=$1", [
    event.id,
  ]);
  assert.deepEqual((await app.inject(eventUrl)).json(), { items: [] });
  await pool.query("UPDATE articles SET visible=false WHERE id=$1", [article.id]);

  const adminUrl = `/api/admin/articles/${article.id}`;
  assert.equal((await app.inject(adminUrl)).statusCode, 401);
  const email = `${tag}@example.test`;
  const registration = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    payload: { email, password: "preview-test-password" },
  });
  assert.equal(registration.statusCode, 201, registration.body);
  const headers = { cookie: registration.headers["set-cookie"].split(";")[0] };
  assert.equal((await app.inject({ url: adminUrl, headers })).statusCode, 403);
  await pool.query("UPDATE users SET role='admin' WHERE email=$1", [email]);
  const preview = await app.inject({ url: adminUrl, headers });
  assert.equal(preview.statusCode, 200, preview.body);
  assert.equal(preview.json().visible, false);
  assert.equal(preview.json().content, "Texto importado");
});
