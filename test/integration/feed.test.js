import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { createPool } from "../../backend/src/database/index.js";
import {
  feedInteraction,
  personalizedFeed,
  rankFeed,
  readingSummary,
} from "../../backend/src/modules/platform/feed.js";
import { MODEL_VERSION } from "../../backend/src/shared.js";

const pool = createPool(process.env.TEST_DATABASE_URL);
after(() => pool.end());
test("resumo calcula percentuais só sobre leituras com tema", async (t) => {
  const client = await pool.connect();
  t.after(async () => {
    try {
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  });
  await client.query("BEGIN");
  const {
    rows: [user],
  } = await client.query(
    "INSERT INTO users(name,email) VALUES('Leituras por tema',$1) RETURNING id",
    [`${randomUUID()}@example.test`],
  );
  const { rows: events } = await client.query(`
    INSERT INTO events(title,status,topics)
    VALUES ('Sem classificação','processed',ARRAY[]::text[]),
           ('Rótulo genérico','processed',ARRAY['Sem tema']),
           ('Tema após lacuna','processed',ARRAY[' ','  Economia  ']),
           ('Tema preenchido','processed',ARRAY['Juros']) RETURNING id`);
  await client.query(
    `INSERT INTO feed_progress(user_id,event_id,seconds,fingerprint)
     SELECT $1,id,30,'reading-summary-test' FROM unnest($2::uuid[]) AS ids(id)`,
    [user.id, events.slice(0, 2).map(({ id }) => id)],
  );
  assert.deepEqual(await readingSummary(client, user.id), { items: [] });
  await client.query(
    `INSERT INTO feed_progress(user_id,event_id,seconds,fingerprint)
     SELECT $1,id,30,'reading-summary-test' FROM unnest($2::uuid[]) AS ids(id)`,
    [user.id, events.slice(2).map(({ id }) => id)],
  );
  assert.deepEqual(await readingSummary(client, user.id), {
    items: [
      { topic: "Economia", percentage: 50 },
      { topic: "Juros", percentage: 50 },
    ],
  });
});
test("feed vetorial, leitura idempotente, isolamento, descoberta e sessão estável", async () => {
  const user = (
    await pool.query("INSERT INTO users(name,email) VALUES('Feed',$1) RETURNING id", [
      `${randomUUID()}@example.test`,
    ])
  ).rows[0].id;
  const other = (
    await pool.query("INSERT INTO users(name,email) VALUES('Outro',$1) RETURNING id", [
      `${randomUUID()}@example.test`,
    ])
  ).rows[0].id;
  await pool.query("INSERT INTO user_preferences(user_id,interests) VALUES($1,'{TesteFeed}')", [
    user,
  ]);
  const vector = JSON.stringify(Array.from({ length: 384 }, (_, i) => (i === 383 ? 1 : 0)));
  await pool.query(
    "INSERT INTO feed_profiles(user_id,embedding,model_version,interests) VALUES($1,$2,$3,$4)",
    [user, vector, MODEL_VERSION, ["TesteFeed"]],
  );
  const source = (
    await pool.query("INSERT INTO sources(slug,name,feed_url) VALUES($1,$1,$2) RETURNING id", [
      randomUUID(),
      `https://example.test/${randomUUID()}`,
    ])
  ).rows[0].id;
  const ids = [];
  for (let n = 0; n < 10; n++) {
    const event = (
      await pool.query(
        "INSERT INTO events(title,summary,status,topics,embedding,embedding_version) VALUES($1,'Resumo','processed',$2,$3,$4) RETURNING id",
        [`Feed ${n}`, n < 8 ? ["TesteFeed"] : ["DescobertaFeed"], vector, MODEL_VERSION],
      )
    ).rows[0].id;
    const article = (
      await pool.query(
        "INSERT INTO articles(source_id,url,title,visible) VALUES($1,$2,$3,true) RETURNING id",
        [source, `https://example.test/${randomUUID()}`, `Artigo ${n}`],
      )
    ).rows[0].id;
    await pool.query("INSERT INTO event_articles(event_id,article_id) VALUES($1,$2)", [
      event,
      article,
    ]);
    ids.push(event);
  }
  const first = await personalizedFeed(pool, user, { limit: 2, topic: "TesteFeed" });
  assert.equal(first.items.length, 2);
  assert.ok(Number(first.items[0].similarity) > 0.99);
  const eventId = first.items[0].id;
  const [relatedByTopic, relatedByVector] = ids.filter((id) => id !== eventId);
  await pool.query("UPDATE events SET embedding=NULL,embedding_version=NULL WHERE id=ANY($1)", [
    [relatedByTopic, ...ids.slice(8)],
  ]);
  const send = (type, seconds = 0, requestId = randomUUID()) =>
    feedInteraction(pool, user, { eventId, type, seconds, requestId });
  await send("open");
  assert.deepEqual(await readingSummary(pool, user), { items: [] });
  let feed = await personalizedFeed(pool, user, { topic: "TesteFeed" });
  assert.equal(feed.items.find((e) => e.id === eventId).reading_status, "reading");
  const requestId = randomUUID();
  await send("progress", 15, requestId);
  await send("progress", 15, requestId);
  await send("progress", 15);
  feed = await personalizedFeed(pool, user, { topic: "TesteFeed" });
  assert.equal(feed.items.find((e) => e.id === eventId).reading_status, "read");
  assert.deepEqual(await readingSummary(pool, user), {
    items: [{ topic: "TesteFeed", percentage: 100 }],
  });
  for (const discoveryId of ids.slice(8)) {
    for (const seconds of [15, 15]) {
      await feedInteraction(pool, user, {
        eventId: discoveryId,
        type: "progress",
        seconds,
        requestId: randomUUID(),
      });
    }
  }
  assert.deepEqual(await readingSummary(pool, user), {
    items: [
      { topic: "DescobertaFeed", percentage: 66.7 },
      { topic: "TesteFeed", percentage: 33.3 },
    ],
  });
  assert.deepEqual(await readingSummary(pool, other), { items: [] });
  const learnedFeed = await personalizedFeed(pool, user, { topic: "DescobertaFeed" });
  assert.ok(
    learnedFeed.items.every((item) => item.recommendation_reason === "Com base nas suas leituras"),
  );
  const unfamiliarFeed = await personalizedFeed(pool, other, { topic: "DescobertaFeed" });
  assert.ok(unfamiliarFeed.items.every((item) => item.recommendation_reason === "Para descobrir"));

  const conceptId = (
    await pool.query("INSERT INTO concepts(name) VALUES($1) RETURNING id", [randomUUID()])
  ).rows[0].id;
  await pool.query(
    "INSERT INTO event_concepts(event_id,concept_id,source_type,source_id,method,confidence) VALUES($1,$2,'event',$1,'manual',1)",
    [ids[8], conceptId],
  );
  await pool.query("INSERT INTO user_concepts(user_id,concept_id,status) VALUES($1,$2,'gap')", [
    other,
    conceptId,
  ]);
  const graphFeed = await personalizedFeed(pool, other, { topic: "DescobertaFeed" });
  assert.equal(graphFeed.items[0].id, ids[8]);
  assert.equal(graphFeed.items[0].recommendation_reason, "Para revisar conceitos");
  assert.equal(
    (
      await pool.query("SELECT seconds FROM feed_progress WHERE user_id=$1 AND event_id=$2", [
        user,
        eventId,
      ])
    ).rows[0].seconds,
    30,
  );
  const next = await personalizedFeed(pool, user, {
    limit: 2,
    page: 2,
    topic: "TesteFeed",
    sessionId: first.sessionId,
  });
  assert.ok(next.items.every((e) => !first.items.some((a) => a.id === e.id)));
  assert.equal(
    (await personalizedFeed(pool, other, { topic: "TesteFeed" })).items.find(
      (e) => e.id === eventId,
    ).reading_status,
    "unread",
  );
  await pool.query("UPDATE events SET summary='Nova informação' WHERE id=$1", [eventId]);
  const beforeDismiss = await personalizedFeed(pool, user, { topic: "TesteFeed" });
  assert.equal(beforeDismiss.items.find((e) => e.id === eventId).updated, true);
  await send("dismiss");
  const afterDismiss = await personalizedFeed(pool, user, { topic: "TesteFeed" });
  assert.ok(!afterDismiss.items.some((e) => e.id === eventId));
  const relatedStory = afterDismiss.items.find((e) => e.id === relatedByTopic);
  assert.equal(relatedStory.negative_similarity, 0.7);
  assert.ok(
    relatedStory.relevance < beforeDismiss.items.find((e) => e.id === relatedByTopic).relevance,
  );
  assert.ok(afterDismiss.items.find((e) => e.id === relatedByVector).negative_similarity > 0.99);
  const otherFeed = await personalizedFeed(pool, other, { topic: "TesteFeed" });
  assert.ok(otherFeed.items.some((e) => e.id === eventId));
  assert.ok(otherFeed.items.every((e) => e.negative_similarity === 0));
  const ranked = rankFeed(
    ids.map((id, i) => ({
      id,
      relevance: 1,
      discovery: i >= 8,
      topics: [],
      updated_at: new Date(),
    })),
  );
  assert.equal(ranked[4].discovery, true);
  assert.equal(ranked[9].discovery, true);
});

test("contas novas exploram mais cedo sem dar vaga garantida a temas rejeitados", () => {
  const items = Array.from({ length: 7 }, (_, index) => ({
    id: String(index),
    relevance: 1,
    discovery: index > 3,
    negative_similarity: index === 4 ? 0.7 : 0,
    updated_at: new Date(0),
  }));

  const newAccount = rankFeed(items, { coldStart: true });
  const establishedAccount = rankFeed(items);
  assert.deepEqual(
    newAccount.slice(0, 4).map(({ id }) => id),
    ["0", "5", "1", "6"],
  );
  assert.deepEqual(
    establishedAccount.slice(0, 5).map(({ id }) => id),
    ["0", "1", "2", "3", "5"],
  );
});
