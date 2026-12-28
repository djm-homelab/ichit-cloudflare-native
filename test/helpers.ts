import { env } from "cloudflare:workers";

export async function clearApplicationData(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM journal"),
    env.DB.prepare("DELETE FROM billing_snapshot"),
    env.DB.prepare("DELETE FROM billing_run"),
    env.DB.prepare("DELETE FROM subscription_charge"),
    env.DB.prepare("DELETE FROM subscription_run"),
    env.DB.prepare("DELETE FROM inventory_adjustment"),
    env.DB.prepare("DELETE FROM payment"),
    env.DB.prepare("DELETE FROM purchase"),
    env.DB.prepare("DELETE FROM restock"),
    env.DB.prepare("DELETE FROM members"),
    env.DB.prepare("DELETE FROM item"),
    env.DB.prepare("DELETE FROM category"),
    env.DB.prepare("DELETE FROM users"),
    env.DB.prepare(
      "UPDATE app_state SET state_value = '0' WHERE state_key = 'initial_admin_created'",
    ),
  ]);
  await env.DB.prepare(
    "INSERT INTO category (cat_id, cat_name, default_price_cents) VALUES (1, 'Test category', 0)",
  ).run();
}

export async function createFixtures(options?: {
  stock?: number;
  active?: number;
  memberActive?: number;
  balanceCents?: number;
  priceCents?: number;
}): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO members
         (m_id, first_name, last_name, rank_id, active, ara, balance_cents)
       VALUES (1, 'Test', 'Member', 1, ?, 1, ?)`,
    ).bind(options?.memberActive ?? 1, options?.balanceCents ?? 1000),
    env.DB.prepare(
      `INSERT INTO item (prod_id, name, category, active, price_cents, stock)
       VALUES (1, 'Test product', 1, ?, ?, ?)`,
    ).bind(options?.active ?? 1, options?.priceCents ?? 250, options?.stock ?? 10),
  ]);
}
