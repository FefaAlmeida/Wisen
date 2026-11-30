CREATE TABLE billing_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('test', 'live')),
  plan text NOT NULL CHECK (plan IN ('pro', 'max')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  payer_email text NOT NULL,
  provider_id text,
  state text NOT NULL CHECK (state IN ('creating', 'uncertain', 'pending', 'authorized', 'paused', 'cancelling', 'cancelled', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  synced_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mode, provider_id)
);

CREATE UNIQUE INDEX billing_one_ongoing_subscription ON billing_subscriptions(user_id, mode)
  WHERE state NOT IN ('cancelled', 'failed');

CREATE TABLE billing_invoices (
  subscription_id uuid NOT NULL REFERENCES billing_subscriptions(id) ON DELETE CASCADE,
  provider_id text NOT NULL,
  approved boolean NOT NULL,
  provider_updated_at timestamptz NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL CHECK (period_end > period_start),
  PRIMARY KEY (subscription_id, provider_id)
);

CREATE TABLE billing_generation_usage (
  task_id uuid PRIMARY KEY REFERENCES generation_tasks(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES billing_subscriptions(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL
);

CREATE INDEX generation_billing_usage ON billing_generation_usage(subscription_id, period_start);
