CREATE TABLE billing_run (
  run_id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  period_start TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE billing_snapshot (
  run_id INTEGER NOT NULL REFERENCES billing_run(run_id) ON DELETE RESTRICT,
  member_id INTEGER NOT NULL REFERENCES members(m_id) ON DELETE RESTRICT,
  rank_id INTEGER REFERENCES rank(rank_id) ON DELETE SET NULL,
  rank_abbrev TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  balance_cents INTEGER NOT NULL,
  PRIMARY KEY (run_id, member_id)
);

CREATE INDEX idx_billing_snapshot_run_balance
  ON billing_snapshot(run_id, balance_cents DESC);
