ALTER TABLE generation_tasks ADD COLUMN charge_user_id uuid REFERENCES users ON DELETE SET NULL;
CREATE INDEX generation_tasks_charge_user ON generation_tasks(charge_user_id) WHERE charge_user_id IS NOT NULL;

CREATE TABLE generation_readers (
  task_id uuid NOT NULL REFERENCES generation_tasks ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  PRIMARY KEY(task_id,user_id)
);
