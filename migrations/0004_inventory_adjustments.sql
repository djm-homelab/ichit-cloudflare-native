CREATE TABLE inventory_adjustment (
  adjustment_id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL,
  prod_id INTEGER NOT NULL REFERENCES item(prod_id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (kind IN ('writeoff', 'count')),
  previous_stock INTEGER NOT NULL,
  new_stock INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (request_id, prod_id),
  CHECK (previous_stock != new_stock)
);

CREATE INDEX idx_inventory_adjustment_product_created
  ON inventory_adjustment(prod_id, created_at DESC);
