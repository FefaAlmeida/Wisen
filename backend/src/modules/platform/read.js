const conceptStatus =
  "CASE WHEN uc.next_review < now() AND uc.status = 'mastered' THEN 'review' ELSE uc.status END";

export function platformRead(pool) {
  return {
    async feed(userId, { order = "personalized", q = "", page = 1, limit = 12, topic = "" } = {}) {
      const { rows } = await pool.query(
        `SELECT e.*,count(DISTINCT a.source_id)::int source_count,
    (CASE WHEN EXISTS(SELECT 1 FROM unnest(e.topics) t JOIN unnest(COALESCE(p.interests,'{}'::text[])) i ON lower(t)=lower(i)) THEN 3 ELSE 0 END + exp(-greatest(0,extract(epoch FROM now()-e.updated_at))/604800.0) + .2*least(3,(SELECT count(*) FROM event_concepts ec LEFT JOIN user_concepts uc ON uc.concept_id=ec.concept_id AND uc.user_id=$1 WHERE ec.event_id=e.id AND (uc.status='gap' OR uc.next_review<now())))) AS relevance
   FROM events e JOIN event_articles ea ON ea.event_id=e.id JOIN articles a ON a.id=ea.article_id AND a.visible
   LEFT JOIN user_preferences p ON p.user_id=$1
   WHERE e.lifecycle_status='active' AND e.status='processed' AND ($6='' OR EXISTS(SELECT 1 FROM unnest(e.topics) t WHERE lower(t)=lower($6))) AND ($2='' OR to_tsvector('portuguese',e.title||' '||COALESCE(e.summary,'')) @@ plainto_tsquery('portuguese',$2) OR e.title ILIKE '%'||$2||'%')
   GROUP BY e.id,p.interests ORDER BY CASE WHEN $3='personalized' THEN (CASE WHEN EXISTS(SELECT 1 FROM unnest(e.topics) t JOIN unnest(COALESCE(p.interests,'{}'::text[])) i ON lower(t)=lower(i)) THEN 3 ELSE 0 END + exp(-greatest(0,extract(epoch FROM now()-e.updated_at))/604800.0)) ELSE 0 END DESC,e.updated_at DESC,e.id LIMIT $4 OFFSET $5`,
        [userId, q, order, limit, (page - 1) * limit, topic],
      );
      if (order === "personalized") {
        const remaining = [...rows],
          ranked = [],
          seen = new Map();
        const score = (item) =>
          Number(item.relevance) -
          Math.min(
            0.6,
            (item.topics ?? [])
              .filter((t) => t.toLowerCase() !== "economia")
              .reduce((sum, t) => sum + (seen.get(t) ?? 0), 0) * 0.15,
          );
        while (remaining.length) {
          remaining.sort((a, b) => score(b) - score(a));
          const item = remaining.shift();
          ranked.push(item);
          for (const topic of item.topics ?? []) seen.set(topic, (seen.get(topic) ?? 0) + 1);
        }
        return ranked;
      }
      return rows;
    },
    async event(userId, id) {
      const event = (
        await pool.query(
          "SELECT * FROM events WHERE id=$1 AND lifecycle_status='active' AND status='processed'",
          [id],
        )
      ).rows[0];
      if (!event) return null;
      const articles = (
        await pool.query(
          "SELECT a.id,a.title,a.url,a.published_at,s.name source,s.attribution,s.internal_reading FROM event_articles ea JOIN articles a ON a.id=ea.article_id JOIN sources s ON s.id=a.source_id WHERE ea.event_id=$1 AND a.visible ORDER BY a.published_at,a.id",
          [id],
        )
      ).rows;
      const concepts = (
        await pool.query(
          `SELECT c.*,uc.mastery_score,CASE WHEN uc.next_review<now() AND uc.status='mastered' THEN 'review' ELSE uc.status END status FROM event_concepts ec JOIN concepts c ON c.id=ec.concept_id LEFT JOIN user_concepts uc ON uc.concept_id=c.id AND uc.user_id=$2 WHERE ec.event_id=$1`,
          [id, userId],
        )
      ).rows;
      const entities = (
        await pool.query(
          "SELECT n.* FROM event_entities en JOIN entities n ON n.id=en.entity_id WHERE en.event_id=$1",
          [id],
        )
      ).rows;
      const related = (
        await pool.query(
          "SELECT e.id,e.title FROM event_relations r JOIN events e ON e.id=CASE WHEN r.from_id=$1 THEN r.to_id ELSE r.from_id END WHERE (r.from_id=$1 OR r.to_id=$1) AND e.lifecycle_status='active' AND e.status='processed'",
          [id],
        )
      ).rows;
      return { ...event, articles, concepts, entities, related };
    },
    async article(id) {
      return (
        (
          await pool.query(
            "SELECT a.*,s.name source,s.attribution,s.internal_reading,ea.event_id FROM articles a JOIN sources s ON s.id=a.source_id LEFT JOIN event_articles ea ON ea.article_id=a.id WHERE a.id=$1 AND a.visible",
            [id],
          )
        ).rows[0] ?? null
      );
    },
    async concepts(userId, { q = "", page = 1, limit = 30, status, order = "alphabetical" } = {}) {
      const { rows } = await pool.query(
        `WITH matches AS (
           SELECT c.*, uc.mastery_score, ${conceptStatus} AS status, uc.last_review, uc.next_review,
                  uc.last_exposure
           FROM concepts c
           LEFT JOIN user_concepts uc ON uc.concept_id = c.id AND uc.user_id = $1
           WHERE $2 = '' OR c.name ILIKE '%' || $2 || '%'
              OR EXISTS (
                SELECT 1 FROM concept_aliases ca
                WHERE ca.concept_id = c.id AND ca.alias ILIKE '%' || $2 || '%'
              )
         )
         SELECT ARRAY(
           SELECT to_jsonb(m) - 'last_exposure'
           FROM matches m
           WHERE $5::text IS NULL OR m.status = $5
           ORDER BY
             CASE WHEN $6 = 'personalized' THEN coalesce(m.status IN ('gap', 'review'), false) END DESC,
             CASE WHEN $6 = 'personalized' THEN greatest(m.last_review, m.last_exposure) END DESC NULLS LAST,
             CASE WHEN $6 = 'recent' THEN m.created_at END DESC NULLS LAST,
             m.name, m.id
           LIMIT $3 OFFSET $4
         ) AS items,
         json_build_object(
           'total', count(*),
           'gap', count(*) FILTER (WHERE status = 'gap'),
           'review', count(*) FILTER (WHERE status = 'review'),
           'mastered', count(*) FILTER (WHERE status = 'mastered')
         ) AS counts
         FROM matches`,
        [userId, q, limit, (page - 1) * limit, status ?? null, order],
      );
      return rows[0];
    },
    async concept(userId, id, { mock = false } = {}) {
      const concept = (
        await pool.query(
          `SELECT c.*, uc.mastery_score, ${conceptStatus} AS status, uc.next_review, uc.last_review,
             EXISTS(SELECT 1 FROM question_bank q WHERE q.concept_id=c.id
               AND ($3 OR q.prompt NOT LIKE '[Demonstração]%')) AS has_review_questions
           FROM concepts c LEFT JOIN user_concepts uc ON uc.concept_id=c.id AND uc.user_id=$2
           WHERE c.id=$1`,
          [id, userId, mock],
        )
      ).rows[0];
      if (!concept) return null;
      const aliases = (
        await pool.query("SELECT alias FROM concept_aliases WHERE concept_id=$1", [id])
      ).rows;
      const relations = (
        await pool.query(
          "SELECT r.*,c.name FROM concept_relations r JOIN concepts c ON c.id=r.to_id WHERE r.from_id=$1",
          [id],
        )
      ).rows;
      const events = (
        await pool.query(
          "SELECT e.* FROM event_concepts ec JOIN events e ON e.id=ec.event_id WHERE ec.concept_id=$1 AND e.status='processed' AND e.lifecycle_status='active' ORDER BY e.updated_at DESC LIMIT 10",
          [id],
        )
      ).rows;
      const history = (
        await pool.query(
          "SELECT type,evidence,created_at FROM user_interactions WHERE user_id=$1 AND concept_id=$2 ORDER BY created_at DESC LIMIT 30",
          [userId, id],
        )
      ).rows;
      return { ...concept, aliases, relations, events, history };
    },
    async reviews(userId, { today, id, mock = false } = {}) {
      return (
        await pool.query(
          `SELECT r.id,r.concept_id,r.due_at,r.format,r.question,c.name,
                  NULLIF(trim(q.hint), '') AS hint
           FROM reviews r JOIN concepts c ON c.id=r.concept_id
           LEFT JOIN question_bank q ON q.id=r.question_id
           WHERE r.user_id=$1 AND r.completed_at IS NULL AND ($2::uuid IS NULL OR r.id=$2)
             AND ($4 OR (r.question->>'prompt' LIKE '[Demonstração]%') IS NOT TRUE)
             AND (NOT $3 OR r.due_at < (((now() AT TIME ZONE 'America/Sao_Paulo')::date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo'))
           ORDER BY r.due_at,r.id LIMIT 100`,
          [userId, id ?? null, today === "true", mock],
        )
      ).rows;
    },
    async saved(userId) {
      return (
        await pool.query(
          `SELECT s.id,s.concept_id,s.article_id,s.event_id,s.created_at,
                  COALESCE(a.title,e.title,c.name) title,
                  COALESCE(c.description,e.summary,left(a.content,350)) description,
                  COALESCE(e.topics[1],source.name) category
           FROM saved_contents s
           LEFT JOIN articles a ON a.id=s.article_id AND a.visible
           LEFT JOIN sources source ON source.id=a.source_id
           LEFT JOIN events e ON e.id=s.event_id AND e.lifecycle_status='active' AND e.status='processed'
           LEFT JOIN concepts c ON c.id=s.concept_id
           WHERE s.user_id=$1 AND COALESCE(a.title,e.title,c.name) IS NOT NULL
           ORDER BY s.created_at DESC,s.id DESC`,
          [userId],
        )
      ).rows;
    },
    async search(userId, q) {
      return {
        events: await this.feed(userId, { q }),
        concepts: (await this.concepts(userId, { q })).items,
        articles: (
          await pool.query(
            "SELECT id,title,url FROM articles WHERE visible AND processing_status='processed' AND to_tsvector('portuguese',title||' '||COALESCE(content,'')) @@ plainto_tsquery('portuguese',$1) ORDER BY published_at DESC LIMIT 20",
            [q],
          )
        ).rows,
        entities: (
          await pool.query(
            "SELECT id,name,type,description FROM entities WHERE name ILIKE '%'||$1||'%' LIMIT 20",
            [q],
          )
        ).rows,
      };
    },
  };
}
