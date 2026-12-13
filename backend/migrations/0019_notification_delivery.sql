ALTER TABLE mail_outbox ADD COLUMN notification_key text;
ALTER TABLE mail_outbox DROP CONSTRAINT mail_outbox_status_check;
ALTER TABLE mail_outbox ADD CONSTRAINT mail_outbox_status_check
  CHECK (status IN ('pending','sending','sent','failed','cancelled'));
CREATE UNIQUE INDEX mail_notification_period ON mail_outbox(user_id,notification_key)
  WHERE notification_key IS NOT NULL;
