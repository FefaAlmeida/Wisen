CREATE TABLE billing_pro_offers (
  mode text PRIMARY KEY CHECK (mode IN ('test', 'live')),
  starts_at timestamptz NOT NULL
);

ALTER TABLE billing_subscriptions
  ADD COLUMN method text NOT NULL DEFAULT 'card' CHECK (method IN ('card', 'pix')),
  ADD COLUMN intro_amount_cents integer CHECK (intro_amount_cents > 0 AND intro_amount_cents < amount_cents),
  ADD COLUMN intro_invoice_id text,
  ADD COLUMN intro_renewed_at timestamptz,
  ADD COLUMN pix jsonb,
  ADD COLUMN pix_updated_at timestamptz;

ALTER TABLE billing_subscriptions DROP CONSTRAINT billing_subscriptions_state_check;
ALTER TABLE billing_subscriptions ADD CONSTRAINT billing_subscriptions_state_check
  CHECK (state IN ('creating', 'uncertain', 'pending', 'authorized', 'paused', 'cancelling', 'cancelled', 'failed', 'paid'));

DROP INDEX billing_one_ongoing_subscription;
CREATE UNIQUE INDEX billing_one_ongoing_subscription ON billing_subscriptions(user_id, mode)
  WHERE state NOT IN ('cancelled', 'failed', 'paid');
