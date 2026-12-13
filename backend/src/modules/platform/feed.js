import { transaction } from "../../database/index.js";
import { MODEL_VERSION } from "../../shared.js";

export const READ_SECONDS = 30;

export function rankFeed(items, { coldStart = false } = {}) {
  const remaining = [...items],
    result = [],
    seen = new Map();
  const repetitionPenalty = coldStart ? 0.2 : 0.08;
  const score = (e) =>
    Number(e.relevance) -
    (e.topics ?? []).reduce((n, t) => n + (seen.get(t) ?? 0) * repetitionPenalty, 0);
  while (remaining.length) {
    remaining.sort(
      (a, b) => score(b) - score(a) || b.updated_at - a.updated_at || a.id.localeCompare(b.id),
    );
    const position = result.length % 5;
    const discovery = coldStart ? position === 1 || position === 3 : position === 4;
    let index = remaining.findIndex(
      (e) => Boolean(e.discovery) === discovery && Number(e.negative_similarity ?? 0) < 0.7,
    );
    if (index < 0) index = 0;
    const [item] = remaining.splice(index, 1);
    result.push(item);
    for (const topic of item.topics ?? []) seen.set(topic, (seen.get(topic) ?? 0) + 1);
  }
  return result;
}

export const fingerprint = `md5(e.title||coalesce(e.summary,'')||coalesce((SELECT string_agg(a.id::text||coalesce(a.content_hash,''),',' ORDER BY a.id) FROM event_articles ea JOIN articles a ON a.id=ea.article_id AND a.visible WHERE ea.event_id=e.id),''))`;

export async function readingSummary(pool, userId) {
  const { rows } = await pool.query(
    `WITH reads AS (
      SELECT primary_topic.topic
      FROM feed_progress fp JOIN events e ON e.id = fp.event_id
      CROSS JOIN LATERAL (
        SELECT btrim(t.name) AS topic
        FROM unnest(e.topics) WITH ORDINALITY AS t(name, position)
        WHERE lower(btrim(t.name)) NOT IN ('', 'sem tema')
        ORDER BY t.position LIMIT 1
      ) primary_topic
      WHERE fp.user_id = $1 AND fp.seconds >= ${READ_SECONDS}
        AND NOT fp.dismissed AND e.lifecycle_status='active' AND e.status='processed'
    ), counts AS (
      SELECT topic, count(*) AS reads FROM reads GROUP BY topic
    )
    SELECT topic, round(100 * reads / sum(reads) OVER (), 1)::float AS percentage
    FROM counts ORDER BY reads DESC, topic LIMIT 4`,
    [userId],
  );
  return { items: rows };
}

export async function personalizedFeed(
  pool,
  userId,
  { order = "personalized", q = "", page = 1, limit = 12, topic = "", sessionId } = {},
) {
  const filters = { order, q, topic };
  const { rows } = await pool.query(
    `
    WITH saved_events AS (
      SELECT coalesce(s.event_id,ea.event_id) event_id,max(s.created_at) saved_at
      FROM saved_contents s LEFT JOIN event_articles ea ON ea.article_id=s.article_id
      WHERE s.user_id=$1 AND s.created_at>now()-interval '90 days'
      AND coalesce(s.event_id,ea.event_id) IS NOT NULL
      GROUP BY 1
    ), history AS (
      SELECT CASE WHEN e.embedding_version=$2 AND vector_norm(e.embedding)>0 THEN e.embedding END embedding,
        e.topics, (CASE WHEN s.event_id IS NOT NULL THEN 5 WHEN fp.seconds>=${READ_SECONDS} THEN 3 ELSE 1 END)
          *exp(-extract(epoch FROM now()-greatest(fp.updated_at,s.saved_at))/2592000.0) weight,
        (s.event_id IS NOT NULL OR coalesce(fp.seconds>=${READ_SECONDS},false)) engaged
      FROM (SELECT * FROM feed_progress WHERE user_id=$1) fp
      FULL JOIN saved_events s USING(event_id)
      JOIN events e ON e.id=coalesce(fp.event_id,s.event_id)
      WHERE NOT coalesce(fp.dismissed,false)
      AND greatest(fp.updated_at,s.saved_at)>now()-interval '90 days'
    ), topic_affinity AS (
      SELECT topic.topic, sum(h.weight) weight
      FROM history h CROSS JOIN LATERAL (
        SELECT DISTINCT lower(btrim(t)) topic FROM unnest(h.topics) t WHERE btrim(t)<>''
      ) topic GROUP BY topic.topic
    ), profile_strength AS (
      SELECT count(*) FILTER (WHERE engaged)<5 cold_start FROM history
    ), profile AS (
      SELECT avg(embedding) embedding FROM (
        SELECT h.embedding FROM history h CROSS JOIN LATERAL generate_series(1,greatest(1,ceil(h.weight)::int)) w WHERE h.embedding IS NOT NULL
        UNION ALL SELECT f.embedding FROM feed_profiles f CROSS JOIN generate_series(1,3) w WHERE f.user_id=$1 AND f.model_version=$2 AND f.interests=(SELECT interests FROM user_preferences WHERE user_id=$1)
      ) weighted
    ), dislikes AS (
      SELECT e.topics, CASE WHEN e.embedding_version=$2 AND vector_norm(e.embedding)>0 THEN e.embedding END embedding
      FROM feed_progress f JOIN events e ON e.id=f.event_id WHERE f.user_id=$1 AND f.dismissed
    ), disliked_topics AS (
      SELECT DISTINCT lower(btrim(t)) topic FROM dislikes d,unnest(d.topics) t WHERE btrim(t)<>''
    ), candidates AS (
      SELECT e.id,e.title,e.summary,e.topics,e.updated_at,
      (SELECT count(DISTINCT a.source_id)::int FROM event_articles ea JOIN articles a ON a.id=ea.article_id AND a.visible WHERE ea.event_id=e.id) source_count,
      CASE WHEN fp.seconds>=${READ_SECONDS} THEN 'read' WHEN fp.event_id IS NOT NULL THEN 'reading' ELSE 'unread' END reading_status,
      coalesce(fp.fingerprint<>${fingerprint},false) updated,
      EXISTS(SELECT 1 FROM unnest(e.topics) t WHERE lower(t)=ANY(SELECT lower(i) FROM user_preferences p,unnest(p.interests) i WHERE p.user_id=$1)) matched,
      coalesce((SELECT max(a.weight/(a.weight+3)) FROM unnest(e.topics) t JOIN topic_affinity a ON a.topic=lower(btrim(t))),0) affinity,
      CASE WHEN e.embedding_version=$2 AND vector_norm(e.embedding)>0 AND vector_norm(p.embedding)>0 THEN greatest(0,1-(e.embedding <=> p.embedding)) END similarity,
      exp(-greatest(0,extract(epoch FROM now()-e.updated_at))/604800.0) freshness,
      greatest(
        CASE WHEN e.embedding_version=$2 AND vector_norm(e.embedding)>0
          THEN (SELECT max(1-(e.embedding <=> d.embedding)) FROM dislikes d WHERE d.embedding IS NOT NULL) END,
        CASE WHEN EXISTS(SELECT 1 FROM unnest(e.topics) t JOIN disliked_topics d ON d.topic=lower(btrim(t))) THEN .7 ELSE 0 END
      ) negative_similarity,
      least(1,(SELECT count(*)::float/3 FROM event_concepts ec JOIN user_concepts uc ON uc.concept_id=ec.concept_id AND uc.user_id=$1 WHERE ec.event_id=e.id AND (uc.status='gap' OR uc.next_review<now()))) learning
      FROM events e CROSS JOIN profile p LEFT JOIN feed_progress fp ON fp.event_id=e.id AND fp.user_id=$1
      WHERE e.lifecycle_status='active' AND e.status='processed' AND NOT coalesce(fp.dismissed,false)
      AND EXISTS(SELECT 1 FROM event_articles ea JOIN articles a ON a.id=ea.article_id AND a.visible WHERE ea.event_id=e.id)
      AND ($3='' OR e.title ILIKE '%'||$3||'%' OR e.summary ILIKE '%'||$3||'%')
      AND ($4='' OR $4=ANY(e.topics))
    ) SELECT candidates.*,cold_start,affinity>0 habitual,NOT(matched OR affinity>0) discovery,
      (1-negative_similarity*.5)*((coalesce(similarity,0)*.4+matched::int*.2+affinity*.15+freshness*.15+learning*.1)/(CASE WHEN similarity IS NULL THEN .6 ELSE 1 END)) * CASE WHEN updated THEN 1 WHEN reading_status='read' THEN .5 WHEN reading_status='reading' THEN .85 ELSE 1 END relevance,
      CASE WHEN matched THEN 'Dos seus interesses' WHEN affinity>0 THEN 'Com base nas suas leituras' WHEN learning>0 THEN 'Para revisar conceitos' ELSE 'Para descobrir' END recommendation_reason
    FROM candidates CROSS JOIN profile_strength`,
    [userId, MODEL_VERSION, q, topic],
  );
  let session =
    sessionId &&
    (
      await pool.query(
        "SELECT * FROM feed_sessions WHERE id=$1 AND user_id=$2 AND expires_at>now() AND filters=$3::jsonb",
        [sessionId, userId, JSON.stringify(filters)],
      )
    ).rows[0];
  if (!session) {
    const ranked =
      order === "recent"
        ? rows.sort((a, b) => b.updated_at - a.updated_at || a.id.localeCompare(b.id))
        : rankFeed(rows, { coldStart: rows[0]?.cold_start });
    session = (
      await pool.query(
        "INSERT INTO feed_sessions(user_id,filters,event_ids) VALUES($1,$2,$3) RETURNING *",
        [userId, JSON.stringify(filters), ranked.map((e) => e.id)],
      )
    ).rows[0];
    await pool.query("DELETE FROM feed_sessions WHERE expires_at<now()");
  }
  const byId = new Map(rows.map((e) => [e.id, e]));
  const items = session.event_ids;
  return {
    items: items
      .slice((page - 1) * limit, page * limit)
      .map((id) => byId.get(id))
      .filter(Boolean),
    sessionId: session.id,
    hasMore: page * limit < items.length,
  };
}

export async function feedInteraction(pool, userId, { eventId, type, seconds = 0, requestId }) {
  return transaction(pool, async (c) => {
    const event = (
      await c.query(
        `SELECT ${fingerprint} fingerprint FROM events e WHERE e.id=$1 AND e.lifecycle_status='active' AND EXISTS(SELECT 1 FROM event_articles ea JOIN articles a ON a.id=ea.article_id AND a.visible WHERE ea.event_id=e.id)`,
        [eventId],
      )
    ).rows[0];
    if (!event) throw Object.assign(new Error("Notícia não encontrada"), { statusCode: 404 });
    const inserted = await c.query(
      "INSERT INTO feed_actions(request_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING request_id",
      [requestId, userId],
    );
    if (inserted.rowCount)
      await c.query(
        `INSERT INTO feed_progress(user_id,event_id,seconds,dismissed,fingerprint) VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,event_id) DO UPDATE SET seconds=CASE WHEN feed_progress.fingerprint=excluded.fingerprint THEN feed_progress.seconds ELSE 0 END+excluded.seconds,dismissed=feed_progress.dismissed OR excluded.dismissed,fingerprint=excluded.fingerprint,updated_at=now()`,
        [userId, eventId, type === "progress" ? seconds : 0, type === "dismiss", event.fingerprint],
      );
    return { saved: true };
  });
}
