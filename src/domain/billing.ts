import { DomainError } from "./finance";

export interface BillingRun {
  run_id: number;
  request_id: string;
  period_start: string;
  created_at: string;
}

export interface BillingBalance {
  run_id: number;
  member_id: number;
  rank_id: number | null;
  rank_abbrev: string | null;
  first_name: string;
  last_name: string;
  balance_cents: number;
}

export interface BillingActivity {
  created_at: string;
  activity_type: "Purchase" | "Payment" | "Journal";
  description: string;
  amount_cents: number | null;
  quantity: number | null;
}

function validRequestId(requestId: string): boolean {
  return /^[A-Za-z0-9-]{8,80}$/.test(requestId);
}

export async function findBillingRun(
  db: D1Database,
  runId: number,
): Promise<BillingRun | null> {
  return db
    .prepare(
      "SELECT run_id, request_id, period_start, created_at FROM billing_run WHERE run_id = ?",
    )
    .bind(runId)
    .first<BillingRun>();
}

export async function getBillingBalances(
  db: D1Database,
  runId: number,
): Promise<BillingBalance[]> {
  const result = await db
    .prepare(
      `SELECT run_id, member_id, rank_id, rank_abbrev, first_name, last_name,
              balance_cents
       FROM billing_snapshot WHERE run_id = ?
       ORDER BY rank_id DESC, last_name, first_name`,
    )
    .bind(runId)
    .all<BillingBalance>();
  return result.results;
}

export async function findBillingBalance(
  db: D1Database,
  runId: number,
  memberId: number,
): Promise<BillingBalance | null> {
  return db
    .prepare(
      `SELECT run_id, member_id, rank_id, rank_abbrev, first_name, last_name,
              balance_cents
       FROM billing_snapshot WHERE run_id = ? AND member_id = ?`,
    )
    .bind(runId, memberId)
    .first<BillingBalance>();
}

export async function getBillingActivity(
  db: D1Database,
  run: BillingRun,
  memberId: number,
  page: number,
): Promise<{ rows: BillingActivity[]; hasMore: boolean }> {
  const result = await db
    .prepare(
      `SELECT created_at, activity_type, description, amount_cents, quantity
       FROM (
         SELECT p.created_at, 'Purchase' AS activity_type, i.name AS description,
                p.total_cents AS amount_cents, p.quantity
         FROM purchase p
         JOIN item i ON i.prod_id = p.prod_id
         WHERE p.m_id = ? AND p.created_at >= ? AND p.created_at <= ?
         UNION ALL
         SELECT p.created_at, 'Payment', p.method || COALESCE(': ' || p.comment, ''),
                p.amount_cents, NULL
         FROM payment p
         WHERE p.m_id = ? AND p.created_at >= ? AND p.created_at <= ?
         UNION ALL
         SELECT j.timestamp, 'Journal',
                e.event_description ||
                  CASE WHEN i.name IS NULL THEN '' ELSE ': ' || i.name END ||
                  CASE WHEN j.comment IS NULL OR j.comment = '' THEN ''
                       ELSE ' - ' || j.comment END,
                NULL, NULL
         FROM journal j
         JOIN event_types e ON e.event_type = j.event_type
         LEFT JOIN item i ON i.prod_id = j.product_id
         WHERE j.member_id = ? AND j.timestamp >= ? AND j.timestamp <= ?
           AND j.event_type NOT IN (400, 500, 701)
       )
       ORDER BY created_at DESC, activity_type
       LIMIT 101 OFFSET ?`,
    )
    .bind(
      memberId,
      run.period_start,
      run.created_at,
      memberId,
      run.period_start,
      run.created_at,
      memberId,
      run.period_start,
      run.created_at,
      (page - 1) * 100,
    )
    .all<BillingActivity>();
  return {
    rows: result.results.slice(0, 100),
    hasMore: result.results.length > 100,
  };
}

export async function generateBillingSnapshot(
  db: D1Database,
  requestId: string,
): Promise<BillingRun> {
  if (!validRequestId(requestId)) throw new DomainError("Invalid billing request.");

  const existing = await db
    .prepare(
      "SELECT run_id, request_id, period_start, created_at FROM billing_run WHERE request_id = ?",
    )
    .bind(requestId)
    .first<BillingRun>();
  if (existing) return existing;

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO billing_run (request_id, period_start)
           VALUES (?, COALESCE(
             (SELECT MAX(created_at) FROM billing_run),
             '1970-01-01 00:00:00'
           ))`,
        )
        .bind(requestId),
      db
        .prepare(
          `INSERT INTO journal (event_type, comment)
           SELECT 700, 'Billing snapshot generated at ' || created_at
           FROM billing_run WHERE request_id = ?`,
        )
        .bind(requestId),
      db
        .prepare(
          `INSERT INTO billing_snapshot
             (run_id, member_id, rank_id, rank_abbrev, first_name, last_name, balance_cents)
           SELECT (SELECT run_id FROM billing_run WHERE request_id = ?),
                  m.m_id, m.rank_id, r.rank_abbrev, m.first_name, m.last_name, m.balance_cents
           FROM members m
           LEFT JOIN rank r ON r.rank_id = m.rank_id
           WHERE EXISTS (
             SELECT 1 FROM billing_run WHERE request_id = ?
           )`,
        )
        .bind(requestId, requestId),
      db
        .prepare(
          `INSERT INTO journal (event_type, member_id, comment)
           SELECT 701, m.m_id, 'Balance at bill (cents): ' || m.balance_cents
           FROM members m
           WHERE EXISTS (
             SELECT 1 FROM billing_run WHERE request_id = ?
           )`,
        )
        .bind(requestId),
    ]);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("billing_run.request_id")
    ) {
      const duplicate = await db
        .prepare(
          "SELECT run_id, request_id, period_start, created_at FROM billing_run WHERE request_id = ?",
        )
        .bind(requestId)
        .first<BillingRun>();
      if (duplicate) return duplicate;
    }
    throw error;
  }

  const created = await db
    .prepare(
      "SELECT run_id, request_id, period_start, created_at FROM billing_run WHERE request_id = ?",
    )
    .bind(requestId)
    .first<BillingRun>();
  if (!created) throw new DomainError("Billing snapshot could not be generated.", 409);
  return created;
}
