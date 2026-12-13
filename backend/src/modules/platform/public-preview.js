import { z } from "zod";

export function publicPreviewController(app, pool) {
  app.get(
    "/api/public-preview/:resource",
    {
      config: { rateLimit: { max: 120, timeWindow: "1 minute" } },
      schema: {
        params: z.object({ resource: z.enum(["news", "concepts"]) }),
        querystring: z.object({
          id: z.uuid().optional(),
          q: z.string().trim().max(120).optional(),
        }),
      },
    },
    async (req) => {
      const { id, q = "" } = req.query;
      const { rows } = await pool.query(
        req.params.resource === "news"
          ? `SELECT e.id,e.title,e.summary,e.topics,to_char(e.started_at AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY') AS date,
               publications.source_count,
               CASE WHEN $1::uuid IS NOT NULL THEN publications.items END AS sources,
               CASE WHEN $1::uuid IS NOT NULL THEN (
                 SELECT jsonb_agg(jsonb_build_object('id',c.id,'title',c.name) ORDER BY c.name,c.id)
                 FROM event_concepts ec JOIN concepts c ON c.id=ec.concept_id
                 WHERE ec.event_id=e.id AND c.curated AND nullif(trim(c.description),'') IS NOT NULL
               ) END AS concepts
             FROM events e CROSS JOIN LATERAL (
               SELECT count(DISTINCT s.id)::int AS source_count,
                 jsonb_agg(jsonb_build_object('name',s.name,'url',a.url) ORDER BY a.published_at DESC NULLS LAST,a.id) AS items
               FROM event_articles ea JOIN articles a ON a.id=ea.article_id JOIN sources s ON s.id=a.source_id
               WHERE ea.event_id=e.id AND a.visible AND s.slug<>'wisen-demo' AND a.url ~* '^https?://'
             ) publications
             WHERE e.lifecycle_status='active' AND e.status='processed' AND e.curated
               AND e.news->>'simulated' IS DISTINCT FROM 'true' AND publications.items IS NOT NULL
               AND ($1::uuid IS NULL OR e.id=$1) AND ($2='' OR e.title ILIKE '%'||$2||'%')
             ORDER BY e.started_at DESC NULLS LAST,e.id LIMIT 24`
          : `SELECT id,name AS title,description AS summary FROM concepts
             WHERE curated AND nullif(trim(description),'') IS NOT NULL
               AND ($1::uuid IS NULL OR id=$1) AND ($2='' OR name ILIKE '%'||$2||'%')
             ORDER BY name,id LIMIT 24`,
        [id ?? null, q],
      );
      return { items: rows };
    },
  );
}
