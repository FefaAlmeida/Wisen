import { managedAccountFilter } from "../accounts/admin-users.js";

export async function adminDashboard(pool) {
  const { rows } = await pool.query(`
    WITH clock AS (
      SELECT now() AS now_at,
        date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') AS month
    ), periods AS (
      SELECT now_at,
        month AT TIME ZONE 'America/Sao_Paulo' AS month_start,
        (month - interval '1 month') AT TIME ZONE 'America/Sao_Paulo' AS previous_month,
        (month - interval '5 months') AT TIME ZONE 'America/Sao_Paulo' AS history_start
      FROM clock
    ), months AS (
      SELECT series.month FROM clock, LATERAL generate_series(
        clock.month - interval '5 months', clock.month, interval '1 month'
      ) AS series(month)
    ), clients AS (
      SELECT id, name, created_at FROM users WHERE role = 'user' AND ${managedAccountFilter}
    ), reads AS (
      SELECT f.user_id, f.event_id, f.seconds
      FROM feed_progress f JOIN clients u ON u.id = f.user_id
      WHERE f.seconds >= 30
    ), reviews_done AS (
      SELECT r.user_id, r.completed_at AS at
      FROM reviews r JOIN clients u ON u.id = r.user_id WHERE r.completed_at IS NOT NULL
      UNION ALL
      SELECT s.user_id, i.completed_at AS at
      FROM review_session_items i JOIN review_sessions s ON s.id = i.session_id
      JOIN clients u ON u.id = s.user_id WHERE i.completed_at IS NOT NULL
    ), activity AS (
      SELECT a.user_id, a.created_at AS at FROM feed_actions a
      JOIN clients u ON u.id = a.user_id CROSS JOIN periods p WHERE a.created_at >= p.history_start
      UNION
      SELECT i.user_id, i.created_at FROM user_interactions i
      JOIN clients u ON u.id = i.user_id CROSS JOIN periods p WHERE i.created_at >= p.history_start
      UNION
      SELECT r.user_id, r.at FROM reviews_done r CROSS JOIN periods p WHERE r.at >= p.history_start
    ), metric_counts AS (
      SELECT
        (SELECT count(DISTINCT user_id) FROM activity WHERE at >= p.now_at - interval '30 days') AS active,
        (SELECT count(DISTINCT user_id) FROM activity WHERE at >= p.now_at - interval '60 days'
          AND at < p.now_at - interval '30 days') AS active_previous,
        (SELECT count(*) FROM clients WHERE created_at >= p.month_start) AS new_users,
        (SELECT count(*) FROM clients WHERE created_at >= p.previous_month AND created_at < p.month_start) AS new_previous,
        (SELECT count(*) FROM articles WHERE visible AND published_at <= p.now_at) AS published,
        (SELECT count(*) FROM articles WHERE visible AND published_at < p.month_start) AS published_previous,
        (SELECT count(*) FROM events WHERE lifecycle_status = 'active') AS events,
        (SELECT count(*) FROM events WHERE lifecycle_status = 'active' AND created_at < p.month_start) AS events_previous,
        (SELECT count(DISTINCT user_id) FROM reviews_done WHERE at >= p.month_start) AS reviewed,
        (SELECT count(DISTINCT user_id) FROM reviews_done WHERE at >= p.previous_month AND at < p.month_start) AS reviewed_previous,
        (SELECT count(DISTINCT user_id) FROM activity WHERE at >= p.month_start) AS active_month,
        (SELECT count(DISTINCT user_id) FROM activity WHERE at >= p.previous_month AND at < p.month_start) AS active_previous_month
      FROM periods p
    ), read_totals AS (
      SELECT r.event_id, count(*) AS views FROM reads r GROUP BY r.event_id
    ), contents AS (
      SELECT e.id, e.title, coalesce(nullif(btrim(e.topics[1]), ''), 'Sem tema') AS topic, r.views
      FROM read_totals r JOIN events e ON e.id = r.event_id
      WHERE e.lifecycle_status = 'active'
    ), themes AS (
      SELECT topic, sum(views) AS views FROM contents GROUP BY topic ORDER BY views DESC, topic LIMIT 5
    ), theme_distribution AS (
      SELECT topic, views FROM themes
      UNION ALL
      SELECT NULL, sum(views) FROM contents
      WHERE topic NOT IN (SELECT topic FROM themes) HAVING sum(views) > 0
    ), user_reads AS (
      SELECT user_id, count(*) AS reads, sum(seconds) AS seconds FROM reads GROUP BY user_id
    ), user_reviews AS (
      SELECT user_id, count(*) AS reviews FROM reviews_done GROUP BY user_id
    ), rankings AS (
      SELECT u.id, u.name, coalesce(r.reviews, 0) AS reviews,
        coalesce(f.reads, 0) AS reads, coalesce(f.seconds, 0) AS seconds,
        (SELECT avg(mastery_score) FROM user_concepts WHERE user_id = u.id) AS mastery
      FROM clients u LEFT JOIN user_reads f ON u.id = f.user_id LEFT JOIN user_reviews r ON u.id = r.user_id
      WHERE f.user_id IS NOT NULL OR r.user_id IS NOT NULL
      ORDER BY coalesce(r.reviews, 0) + coalesce(f.reads, 0) DESC, u.id LIMIT 5
    ), gaps AS (
      SELECT c.id, c.name, count(*) FILTER (WHERE u.status = 'gap') AS gaps, count(*) AS tracked
      FROM user_concepts u JOIN clients cl ON cl.id = u.user_id JOIN concepts c ON c.id = u.concept_id
      GROUP BY c.id HAVING count(*) FILTER (WHERE u.status = 'gap') > 0
      ORDER BY gaps DESC, c.name LIMIT 5
    ), recent AS (
      SELECT 'user' AS kind, id, created_at AS at FROM clients
      UNION ALL
      SELECT 'article', id, published_at FROM articles WHERE visible AND published_at <= now()
      UNION ALL
      SELECT 'event', id, updated_at FROM events WHERE lifecycle_status = 'active'
      UNION ALL
      SELECT 'concept', id, created_at FROM concepts
      ORDER BY at DESC, kind, id LIMIT 5
    ), monthly AS (
      SELECT to_char(m.month, 'YYYY-MM') AS month,
        (SELECT count(DISTINCT user_id) FROM activity WHERE at >= bounds.start_at AND at < bounds.end_at) AS active,
        (SELECT count(*) FROM clients WHERE created_at >= bounds.start_at AND created_at < bounds.end_at) AS new_users
      FROM months m CROSS JOIN LATERAL (
        SELECT m.month AT TIME ZONE 'America/Sao_Paulo' AS start_at,
          (m.month + interval '1 month') AT TIME ZONE 'America/Sao_Paulo' AS end_at
      ) bounds
    )
    SELECT now() AS "generatedAt",
      (SELECT to_jsonb(metric_counts) FROM metric_counts) AS metrics,
      (SELECT jsonb_agg(monthly ORDER BY month) FROM monthly) AS months,
      coalesce((SELECT sum(views) FROM contents), 0)::text AS "totalReads",
      coalesce((SELECT jsonb_agg(theme_distribution ORDER BY (topic IS NULL), views DESC, topic) FROM theme_distribution), '[]') AS themes,
      coalesce((SELECT jsonb_agg(recent ORDER BY at DESC, kind, id) FROM recent), '[]') AS activity,
      coalesce((SELECT jsonb_agg(rankings ORDER BY reviews + reads DESC, id) FROM rankings), '[]') AS users,
      coalesce((SELECT jsonb_agg(top ORDER BY views DESC, title, id)
        FROM (SELECT * FROM contents ORDER BY views DESC, title, id LIMIT 5) top), '[]') AS contents,
      coalesce((SELECT jsonb_agg(g ORDER BY g.gaps DESC, g.name) FROM gaps g), '[]') AS gaps
  `);
  return rows[0];
}
