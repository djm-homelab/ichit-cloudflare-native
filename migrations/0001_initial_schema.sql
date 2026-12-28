CREATE TABLE rank (
  rank_id INTEGER PRIMARY KEY,
  rank_abbrev TEXT NOT NULL UNIQUE,
  rank_full TEXT NOT NULL
);

CREATE TABLE members (
  m_id INTEGER PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  rank_id INTEGER REFERENCES rank(rank_id) ON DELETE RESTRICT,
  ara INTEGER NOT NULL DEFAULT 1 CHECK (ara IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  balance_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (last_name COLLATE NOCASE, first_name COLLATE NOCASE)
);

CREATE TABLE category (
  cat_id INTEGER PRIMARY KEY,
  cat_name TEXT NOT NULL UNIQUE,
  default_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (default_price_cents >= 0)
);

CREATE TABLE item (
  prod_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category INTEGER NOT NULL REFERENCES category(cat_id) ON DELETE RESTRICT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock INTEGER NOT NULL DEFAULT 0,
  stocktaken INTEGER NOT NULL DEFAULT 1 CHECK (stocktaken IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchase (
  purchase_id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  prod_id INTEGER NOT NULL REFERENCES item(prod_id) ON DELETE RESTRICT,
  m_id INTEGER REFERENCES members(m_id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  sale_type TEXT NOT NULL CHECK (sale_type IN ('member', 'cash', 'shout')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (total_cents = quantity * unit_price_cents),
  CHECK ((sale_type = 'member' AND m_id IS NOT NULL) OR (sale_type != 'member' AND m_id IS NULL))
);

CREATE TABLE payment (
  payment_id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  m_id INTEGER NOT NULL REFERENCES members(m_id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  method TEXT NOT NULL CHECK (method IN ('cash', 'eft', 'recredit')),
  comment TEXT
);

CREATE TABLE restock (
  restock_id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  prod_id INTEGER NOT NULL REFERENCES item(prod_id) ON DELETE RESTRICT,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  qty INTEGER NOT NULL CHECK (qty > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE event_types (
  event_type INTEGER PRIMARY KEY,
  event_description TEXT NOT NULL
);

CREATE TABLE journal (
  event_id INTEGER PRIMARY KEY,
  timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_type INTEGER NOT NULL REFERENCES event_types(event_type),
  member_id INTEGER REFERENCES members(m_id) ON DELETE SET NULL,
  product_id INTEGER REFERENCES item(prod_id) ON DELETE SET NULL,
  comment TEXT
);

CREATE TABLE settings (
  title TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);

CREATE TABLE unit_name (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL
);

CREATE INDEX idx_members_active_rank_name ON members(active, rank_id, last_name, first_name);
CREATE INDEX idx_item_category_active ON item(category, active, name);
CREATE INDEX idx_purchase_member_created ON purchase(m_id, created_at DESC);
CREATE INDEX idx_purchase_created ON purchase(created_at DESC);
CREATE INDEX idx_payment_member_created ON payment(m_id, created_at DESC);
CREATE INDEX idx_journal_member_timestamp ON journal(member_id, timestamp DESC);
CREATE INDEX idx_journal_product_timestamp ON journal(product_id, timestamp DESC);
CREATE INDEX idx_restock_product_created ON restock(prod_id, created_at DESC);
