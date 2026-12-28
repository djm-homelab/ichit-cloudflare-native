import { DomainError } from "./finance";

export interface SubscriptionRun {
  run_id: number;
  request_id: string;
  amount_cents: number;
  member_count: number;
  total_cents: number;
  created_at: string;
}

function validRequestId(requestId: string): boolean {
  return /^[A-Za-z0-9-]{8,80}$/.test(requestId);
}

async function findRun(
  db: D1Database,
  requestId: string,
): Promise<SubscriptionRun | null> {
  return db
    .prepare(
      `SELECT run_id, request_id, amount_cents, member_count, total_cents, created_at
       FROM subscription_run WHERE request_id = ?`,
    )
    .bind(requestId)
    .first<SubscriptionRun>();
}

export async function recordFortnightlySubscriptions(
  db: D1Database,
  requestId: string,
): Promise<SubscriptionRun> {
  if (!validRequestId(requestId)) throw new DomainError("Invalid subscription request.");
  const existing = await findRun(db, requestId);
  if (existing) return existing;

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO subscription_run (request_id, amount_cents)
           SELECT ?, value FROM settings WHERE title = 'subs_amount'`,
        )
        .bind(requestId),
      db
        .prepare(
          `INSERT INTO subscription_charge
             (run_id, member_id, previous_balance_cents, new_balance_cents)
           SELECT r.run_id, m.m_id, m.balance_cents, m.balance_cents + r.amount_cents
           FROM members m
           JOIN subscription_run r ON r.request_id = ?
           WHERE m.ara = 1`,
        )
        .bind(requestId),
      db
        .prepare(
          `UPDATE members
           SET balance_cents = (
             SELECT c.new_balance_cents FROM subscription_charge c
             WHERE c.run_id = (SELECT run_id FROM subscription_run WHERE request_id = ?)
               AND c.member_id = members.m_id
           )
           WHERE m_id IN (
             SELECT member_id FROM subscription_charge
             WHERE run_id = (SELECT run_id FROM subscription_run WHERE request_id = ?)
           )`,
        )
        .bind(requestId, requestId),
      db
        .prepare(
          `INSERT INTO journal (event_type, member_id, comment)
           SELECT 600, member_id, 'Fortnightly subscription added in run ' || run_id
           FROM subscription_charge
           WHERE run_id = (SELECT run_id FROM subscription_run WHERE request_id = ?)`,
        )
        .bind(requestId),
      db
        .prepare(
          `UPDATE subscription_run
           SET member_count = (
                 SELECT COUNT(*) FROM subscription_charge
                 WHERE run_id = subscription_run.run_id
               ),
               total_cents = (
                 SELECT COALESCE(SUM(new_balance_cents - previous_balance_cents), 0)
                 FROM subscription_charge
                 WHERE run_id = subscription_run.run_id
               )
           WHERE request_id = ?`,
        )
        .bind(requestId),
    ]);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("subscription_run.request_id")
    ) {
      const duplicate = await findRun(db, requestId);
      if (duplicate) return duplicate;
    }
    throw error;
  }

  const created = await findRun(db, requestId);
  if (!created) {
    throw new DomainError("Subscription amount is not configured.", 409);
  }
  return created;
}
