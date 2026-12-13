import { READ_SECONDS } from "./feed.js";

export async function knowledgeOverview(pool, userId) {
  const [concepts, evolution, activity] = await Promise.all([
    pool.query(
      `SELECT c.id,c.name,uc.mastery_score,uc.status,uc.last_review,uc.next_review,
        CASE WHEN uc.next_review<now() AND uc.status='mastered' THEN 'review' ELSE uc.status END display_status
       FROM user_concepts uc JOIN concepts c ON c.id=uc.concept_id
       WHERE uc.user_id=$1 ORDER BY uc.next_review NULLS LAST,c.name,c.id`,
      [userId],
    ),
    pool.query(
      `WITH recorded AS (
        SELECT id,concept_id,created_at,(evidence->>'score')::numeric score
        FROM user_interactions WHERE user_id=$1 AND concept_id IS NOT NULL
          AND type IN ('correct','partial','incorrect','gap')
          AND jsonb_typeof(evidence->'score')='number'
      ), changes AS (
        SELECT id,created_at,score,
               lag(score) OVER (PARTITION BY concept_id ORDER BY created_at,id) previous_score
        FROM recorded
      ), estimates AS (
        SELECT id,created_at,(created_at AT TIME ZONE 'America/Sao_Paulo')::date AS local_day,
               round(100 * sum(score-coalesce(previous_score,0)) OVER timeline /
                 count(*) FILTER (WHERE previous_score IS NULL) OVER timeline)::int score
        FROM changes
        WINDOW timeline AS (ORDER BY created_at,id ROWS UNBOUNDED PRECEDING)
      ), days AS (
        SELECT DISTINCT ON (local_day) local_day,score FROM estimates
        WHERE local_day >= (now() AT TIME ZONE 'America/Sao_Paulo')::date - 364
        ORDER BY local_day,created_at DESC,id DESC
      )
      SELECT local_day::text AS date,score FROM days ORDER BY local_day`,
      [userId],
    ),
    pool.query(
      `SELECT id,kind,target_id,title,occurred_at FROM (
         SELECT fp.event_id id,'reading' kind,fp.event_id target_id,e.title,fp.updated_at occurred_at
         FROM feed_progress fp JOIN events e ON e.id=fp.event_id
         WHERE fp.user_id=$1 AND fp.seconds >= $2 AND NOT fp.dismissed
           AND e.lifecycle_status='active' AND e.status='processed'
         UNION ALL
         SELECT s.id,s.format,s.id,NULL,s.completed_at
         FROM review_sessions s WHERE s.user_id=$1 AND s.completed_at IS NOT NULL
         UNION ALL
         SELECT i.id,i.type,i.concept_id,c.name,i.created_at
         FROM user_interactions i JOIN concepts c ON c.id=i.concept_id
         WHERE i.user_id=$1 AND i.type IN ('gap','correct','partial','incorrect')
       ) activities ORDER BY occurred_at DESC,kind,id LIMIT 30`,
      [userId, READ_SECONDS],
    ),
  ]);
  return { items: concepts.rows, evolution: evolution.rows, activity: activity.rows };
}
