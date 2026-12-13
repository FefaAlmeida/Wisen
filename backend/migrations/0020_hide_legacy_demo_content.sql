-- Keep IDs, saved entries, learning history and audit records intact.
UPDATE events e SET lifecycle_status='archived', version=version+1
WHERE e.lifecycle_status='active' AND (
  e.news->>'simulated'='true'
  OR e.summary LIKE '[Análise simulada]%'
  OR (
    EXISTS (SELECT 1 FROM event_articles ea JOIN articles a ON a.id=ea.article_id
            JOIN sources s ON s.id=a.source_id WHERE ea.event_id=e.id AND s.slug='wisen-demo')
    AND NOT EXISTS (SELECT 1 FROM event_articles ea JOIN articles a ON a.id=ea.article_id
                    JOIN sources s ON s.id=a.source_id WHERE ea.event_id=e.id AND s.slug<>'wisen-demo')
  )
);

UPDATE articles a SET visible=false FROM sources s WHERE a.source_id=s.id AND s.slug='wisen-demo';
UPDATE sources SET enabled=false WHERE slug='wisen-demo';

UPDATE users SET active=false
WHERE lower(email)='cliente@wisen.local' AND name='Cliente Demonstração' AND role='user';
