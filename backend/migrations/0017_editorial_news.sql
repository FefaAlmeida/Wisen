ALTER TABLE events ADD COLUMN news jsonb;
ALTER TABLE generation_tasks DROP CONSTRAINT generation_tasks_operation_check;
ALTER TABLE generation_tasks ADD CONSTRAINT generation_tasks_operation_check
  CHECK (operation IN ('analysis','explanation','concept','passage','deepen','questions','grade','news_sources','news_draft'));
