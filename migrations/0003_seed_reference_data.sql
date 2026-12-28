INSERT INTO rank (rank_id, rank_abbrev, rank_full) VALUES
  (1, 'OTH', 'Other'),
  (2, 'MUSN', 'Musician'),
  (3, 'LCPL', 'Lance-Corporal'),
  (4, 'CPL', 'Corporal'),
  (5, 'SGT', 'Sergeant'),
  (6, 'WO2', 'Warrant Officer Class 2'),
  (7, 'WO1', 'Warrant Officer Class 1'),
  (8, 'LT', 'Lieutenant'),
  (9, 'CAPT', 'Captain'),
  (10, 'MAJ', 'Major'),
  (11, 'LTCOL', 'Lieutenant Colonel'),
  (12, 'COL', 'Colonel'),
  (13, 'BRIG', 'Brigadier');

INSERT INTO event_types (event_type, event_description) VALUES
  (100, 'Create Member'),
  (101, 'Modify Member'),
  (102, 'Delete Member'),
  (200, 'Create product'),
  (201, 'Modify product'),
  (202, 'Delete product'),
  (300, 'Create category'),
  (301, 'Modify category'),
  (302, 'Delete category'),
  (400, 'Change stock - Member purchase'),
  (401, 'Write off stock'),
  (402, 'Add Stock - routine restocking'),
  (403, 'Adjust stock up after count'),
  (404, 'Adjust stock down after count'),
  (500, 'Record member payment'),
  (501, 'Record cash sale'),
  (502, 'Record sale from shout'),
  (600, 'Add Fortnightly Subs'),
  (601, 'Add other amount to bill'),
  (602, 'Money Over the Bar'),
  (700, 'Generate Bills'),
  (701, 'Member Balance Snapshot'),
  (800, 'Unchit Product'),
  (900, 'User access changed'),
  (901, 'Settings changed');

INSERT INTO settings (title, value) VALUES
  ('member_green', 0),
  ('member_notice', 5000),
  ('member_warning', 10000),
  ('shout', 4905),
  ('stock_green', 50),
  ('stock_notice', 13),
  ('stock_warning', 3),
  ('subs_amount', 500);

INSERT INTO unit_name (id, name) VALUES (1, '1RAR Band');

INSERT INTO category (cat_id, cat_name, default_price_cents) VALUES
  (1, 'General', 0);
