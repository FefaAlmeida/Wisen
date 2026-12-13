import { encryptMail } from "../../backend/src/modules/accounts/mail-crypto.js";
import { READ_SECONDS } from "../../backend/src/modules/platform/feed.js";

export async function queueLearningNotifications(db, config, at = null) {
  if (!config.RESEND_API_KEY || !config.EMAIL_FROM || !config.OPERATIONS_TOKEN) return;

  const { rows } = await db.query(
    `
    WITH clock AS (
      SELECT coalesce($1::timestamptz,now()) AT TIME ZONE 'America/Sao_Paulo' AS local_now
    ), period AS (
      SELECT local_now::date AS today,
             date_trunc('week',local_now)::date AS week,
             ((local_now::date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo') AS tomorrow,
             date_trunc('week',local_now) AT TIME ZONE 'America/Sao_Paulo' AS week_end,
             (date_trunc('week',local_now)-interval '7 days') AT TIME ZONE 'America/Sao_Paulo' AS week_start
      FROM clock WHERE local_now::time >= time '09:00'
    ), activity AS (
      SELECT user_id, completed_at FROM review_sessions WHERE completed_at IS NOT NULL
      UNION ALL SELECT user_id, completed_at FROM reviews WHERE completed_at IS NOT NULL
    ), weekly_reviews AS (
      SELECT a.user_id, count(*)::int AS total
      FROM period d JOIN activity a ON a.completed_at >= d.week_start AND a.completed_at < d.week_end
      GROUP BY a.user_id
    ), topics AS (
      SELECT fp.user_id, e.topics[1] AS topic, count(*) AS total
      FROM period d JOIN feed_progress fp ON fp.updated_at >= d.week_start AND fp.updated_at < d.week_end
      JOIN events e ON e.id=fp.event_id AND e.status='processed' AND e.lifecycle_status='active'
      WHERE NOT fp.dismissed AND fp.seconds >= ${READ_SECONDS} AND nullif(trim(e.topics[1]),'') IS NOT NULL
      GROUP BY fp.user_id,e.topics[1]
    ), weekly_readings AS (
      SELECT user_id,(array_agg(topic ORDER BY total DESC,topic))[1:3] AS topics FROM topics GROUP BY user_id
    ), candidates AS (
      SELECT r.user_id, 'review:'||d.today AS key, count(*)::int AS total, ARRAY[]::text[] AS topics
      FROM period d JOIN reviews r ON r.completed_at IS NULL AND r.due_at < d.tomorrow
      JOIN question_bank q ON q.id=r.question_id AND q.prompt NOT LIKE '[Demonstração]%'
      JOIN user_preferences p ON p.user_id=r.user_id AND p.review_reminders
      GROUP BY r.user_id,d.today
      UNION ALL
      SELECT coalesce(r.user_id,w.user_id), 'weekly:'||d.week AS key, coalesce(r.total,0), coalesce(w.topics,ARRAY[]::text[])
      FROM weekly_reviews r FULL JOIN weekly_readings w USING(user_id)
      CROSS JOIN period d JOIN user_preferences p ON p.user_id=coalesce(r.user_id,w.user_id) AND p.weekly_summary
    )
    SELECT u.id,u.email,c.key,c.total,c.topics
    FROM candidates c JOIN users u ON u.id=c.user_id
    WHERE u.active AND u.role='user' AND u.email_verified_at IS NOT NULL
      AND ($2::text IS NULL OR EXISTS (
        SELECT 1 FROM billing_subscriptions s JOIN billing_invoices i ON i.subscription_id=s.id
        WHERE s.user_id=u.id AND s.mode=$2 AND i.approved
          AND i.period_start<=now() AND i.period_end>now()
      ))
      AND NOT EXISTS (SELECT 1 FROM mail_outbox m WHERE m.user_id=u.id AND m.notification_key=c.key)
    ORDER BY c.key,u.id LIMIT 50`,
    [at, config.BILLING_ENFORCE_PLANS ? config.BILLING_MODE : null],
  );

  for (const { id, email, key, total, topics } of rows) {
    const reminder = key.startsWith("review:");
    const subject = reminder ? "Revisões de hoje no Wisen" : "Seu resumo semanal no Wisen";
    const message = reminder
      ? `Você tem ${total} ${total === 1 ? "revisão pendente" : "revisões pendentes"}.`
      : `Na última semana, você concluiu ${total} ${total === 1 ? "revisão" : "revisões"}.`;
    const destination = new URL(
      reminder ? "/paginaRevisoes/hoje" : "/paginaConhecimento",
      config.FRONTEND_URL,
    );
    const preferences = new URL("/paginaPerfil", config.FRONTEND_URL);
    const reading = topics.length ? `\nTemas mais lidos: ${topics.join(", ")}.` : "";
    const body = `${message}${reading}\n\n${destination}\n\nGerencie suas notificações em ${preferences}.`;
    await db.query(
      `INSERT INTO mail_outbox(user_id,recipient,subject,body,notification_key)
       VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
      [id, email, subject, encryptMail(body, config), key],
    );
  }
}
