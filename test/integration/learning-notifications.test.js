import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { mailWorker } from "../../ai/src/mail.js";
import { queueLearningNotifications } from "../../ai/src/notifications.js";
import { createPool } from "../../backend/src/database/index.js";
import { decryptMail } from "../../backend/src/modules/accounts/mail-crypto.js";

test("agendamento verifica preferências, usa dados da conta e evita duplicar e-mails", async (t) => {
  const pool = createPool(process.env.TEST_DATABASE_URL);
  t.after(() => pool.end());
  const config = {
    RESEND_API_KEY: "test-provider",
    EMAIL_FROM: "Wisen <test@example.test>",
    EMAIL_DAILY_LIMIT: 10000,
    OPERATIONS_TOKEN: process.env.TEST_OPERATIONS_TOKEN,
    FRONTEND_URL: "https://wisen.example.test",
  };
  const {
    rows: [user],
  } = await pool.query(
    "INSERT INTO users (name,email,password_hash,email_verified_at) VALUES('Teste',$1,'test',now()) RETURNING id,email",
    [`notifications-${randomUUID()}@example.test`],
  );
  const {
    rows: [concept],
  } = await pool.query("INSERT INTO concepts(name) VALUES($1) RETURNING id", [randomUUID()]);
  const {
    rows: [question],
  } = await pool.query(
    `INSERT INTO question_bank(concept_id,prompt,options,correct_index,explanation,rubric)
     VALUES($1,'Pergunta de integração','["A","B","C","D"]',0,'Explicação','Rubrica') RETURNING id`,
    [concept.id],
  );
  await pool.query(
    "INSERT INTO user_preferences(user_id,review_reminders,weekly_summary) VALUES($1,true,true)",
    [user.id],
  );
  await pool.query(
    `INSERT INTO reviews(user_id,concept_id,question_id,due_at,completed_at,format,question)
     VALUES($1,$2,$3,'2032-01-05 12:00Z',NULL,'recognition','{}'),
           ($1,$2,$3,'2032-01-01 12:00Z','2032-01-01 12:00Z','recognition','{}')`,
    [user.id, concept.id, question.id],
  );
  const {
    rows: [event],
  } = await pool.query(
    "INSERT INTO events(title,topics,status) VALUES('Leitura para resumo',ARRAY['Juros'],'processed') RETURNING id",
  );
  await pool.query(
    "INSERT INTO feed_progress(user_id,event_id,seconds,fingerprint,updated_at) VALUES($1,$2,35,'test','2032-01-01 14:00Z')",
    [user.id, event.id],
  );
  const at = new Date("2032-01-05T12:15:00Z");
  await queueLearningNotifications(pool, config, at);
  await queueLearningNotifications(pool, config, at);
  const {
    rows: [reminder, weekly],
  } = await pool.query("SELECT * FROM mail_outbox WHERE user_id=$1 ORDER BY notification_key", [
    user.id,
  ]);
  assert.equal(reminder.notification_key, "review:2032-01-05");
  assert.equal(weekly.notification_key, "weekly:2032-01-05");
  assert.match(decryptMail(reminder.body, config), /1 revisão pendente.*\/paginaRevisoes\/hoje/s);
  assert.match(decryptMail(weekly.body, config), /1 revisão.*Temas mais lidos: Juros/s);
  assert.equal(
    (await pool.query("SELECT 1 FROM mail_outbox WHERE user_id=$1", [user.id])).rowCount,
    2,
  );

  await pool.query("UPDATE user_preferences SET review_reminders=false WHERE user_id=$1", [
    user.id,
  ]);
  let sent = 0;
  const worker = mailWorker(pool, config, async (_url, { body }) => {
    sent++;
    assert.deepEqual(JSON.parse(body).to, [user.email]);
    return Response.json({ id: "provider-test" });
  });
  await worker(reminder.id);
  await worker(weekly.id);
  await worker(weekly.id);
  assert.equal(sent, 1);
  assert.deepEqual(
    (
      await pool.query(
        "SELECT status FROM mail_outbox WHERE user_id=$1 ORDER BY notification_key",
        [user.id],
      )
    ).rows,
    [{ status: "cancelled" }, { status: "sent" }],
  );
});
