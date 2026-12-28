CREATE TABLE subscription_run (
  run_id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  member_count INTEGER NOT NULL DEFAULT 0 CHECK (member_count >= 0),
  total_cents INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE subscription_charge (
  run_id INTEGER NOT NULL REFERENCES subscription_run(run_id) ON DELETE RESTRICT,
  member_id INTEGER NOT NULL REFERENCES members(m_id) ON DELETE RESTRICT,
  previous_balance_cents INTEGER NOT NULL,
  new_balance_cents INTEGER NOT NULL,
  PRIMARY KEY (run_id, member_id)
);

CREATE INDEX idx_subscription_charge_member_run
  ON subscription_charge(member_id, run_id DESC);
