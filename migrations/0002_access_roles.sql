CREATE TABLE users (
  user_id INTEGER PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'operator')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE app_state (
  state_key TEXT PRIMARY KEY,
  state_value TEXT NOT NULL
);

INSERT INTO app_state (state_key, state_value) VALUES ('initial_admin_created', '0');
