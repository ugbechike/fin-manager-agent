CREATE TABLE IF NOT EXISTS authorized_users (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS financial_records (
  user_id text NOT NULL REFERENCES authorized_users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('accounts','transactions','goals','obligations','income','facts','baseline','plans','conversations','imports','debts','budgets','recommendations')),
  id text NOT NULL,
  payload jsonb NOT NULL,
  PRIMARY KEY(user_id, kind, id)
);
CREATE INDEX IF NOT EXISTS records_user_kind ON financial_records(user_id, kind);
CREATE TABLE IF NOT EXISTS audit_events (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES authorized_users(id) ON DELETE CASCADE,
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
