export type SaleType = "member" | "cash" | "shout";
export type PaymentMethod = "cash" | "eft" | "recredit";

export class DomainError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export interface SaleInput {
  requestId: string;
  productId: number;
  quantity: number;
  saleType: SaleType;
  memberId: number | null;
}

export interface SaleRecord {
  purchase_id: number;
  request_id: string;
  prod_id: number;
  product_name: string;
  m_id: number | null;
  quantity: number;
  unit_price_cents: number;
  total_cents: number;
  sale_type: SaleType;
  created_at: string;
  balance_cents: number | null;
}

export interface PaymentInput {
  requestId: string;
  memberId: number;
  amountCents: number;
  method: PaymentMethod;
  comment: string | null;
}

export interface PaymentRecord {
  payment_id: number;
  request_id: string;
  m_id: number;
  created_at: string;
  amount_cents: number;
  method: PaymentMethod;
  comment: string | null;
  balance_cents: number;
}

export interface RestockInput {
  requestId: string;
  productId: number;
  quantity: number;
  unitCostCents: number;
}

export interface RestockRecord {
  restock_id: number;
  request_id: string;
  prod_id: number;
  product_name: string;
  price_cents: number;
  qty: number;
  created_at: string;
  stock: number;
}

function validRequestId(requestId: string): boolean {
  return /^[A-Za-z0-9-]{8,80}$/.test(requestId);
}

function isRequestIdConflict(
  error: unknown,
  table: "purchase" | "payment" | "restock",
): boolean {
  return (
    error instanceof Error &&
    error.message.includes(`UNIQUE constraint failed: ${table}.request_id`)
  );
}

async function findSale(db: D1Database, requestId: string): Promise<SaleRecord | null> {
  return db
    .prepare(
      `SELECT p.purchase_id, p.request_id, p.prod_id, i.name AS product_name,
              p.m_id, p.quantity, p.unit_price_cents, p.total_cents,
              p.sale_type, p.created_at, m.balance_cents
       FROM purchase p
       JOIN item i ON i.prod_id = p.prod_id
       LEFT JOIN members m ON m.m_id = p.m_id
       WHERE p.request_id = ?`,
    )
    .bind(requestId)
    .first<SaleRecord>();
}

export async function recordSale(
  db: D1Database,
  input: SaleInput,
): Promise<SaleRecord> {
  if (
    !validRequestId(input.requestId) ||
    !Number.isSafeInteger(input.productId) ||
    input.productId <= 0 ||
    !Number.isSafeInteger(input.quantity) ||
    input.quantity <= 0 ||
    input.quantity > 1_000_000 ||
    !["member", "cash", "shout"].includes(input.saleType) ||
    (input.saleType === "member" &&
      (!Number.isSafeInteger(input.memberId) || (input.memberId ?? 0) <= 0)) ||
    (input.saleType !== "member" && input.memberId !== null)
  ) {
    throw new DomainError("Invalid sale details.");
  }

  const existing = await findSale(db, input.requestId);
  if (existing) return existing;

  const eventType =
    input.saleType === "member" ? 400 : input.saleType === "cash" ? 501 : 502;
  const insertSale = db
    .prepare(
      `INSERT INTO purchase
         (request_id, prod_id, m_id, quantity, unit_price_cents, total_cents, sale_type)
       SELECT ?, i.prod_id, ?, ?, i.price_cents, i.price_cents * ?, ?
       FROM item i
       WHERE i.prod_id = ? AND i.active = 1
         AND (? IS NULL OR EXISTS (
           SELECT 1 FROM members m WHERE m.m_id = ? AND m.active = 1
         ))`,
    )
    .bind(
      input.requestId,
      input.memberId,
      input.quantity,
      input.quantity,
      input.saleType,
      input.productId,
      input.memberId,
      input.memberId,
    );

  try {
    const statements = [
      insertSale,
      db
        .prepare(
          `UPDATE item SET stock = stock - ?
           WHERE prod_id = ? AND EXISTS (
             SELECT 1 FROM purchase WHERE request_id = ?
           )`,
        )
        .bind(input.quantity, input.productId, input.requestId),
    ];

    if (input.memberId !== null) {
      statements.push(
        db
          .prepare(
            `UPDATE members
             SET balance_cents = balance_cents + (
               SELECT total_cents FROM purchase WHERE request_id = ?
             )
             WHERE m_id = ? AND EXISTS (
               SELECT 1 FROM purchase WHERE request_id = ?
             )`,
          )
          .bind(input.requestId, input.memberId, input.requestId),
      );
    }
    statements.push(
      db
        .prepare(
          `INSERT INTO journal (event_type, member_id, product_id, comment)
           SELECT ?, ?, ?, 'Sale recorded'
           WHERE EXISTS (SELECT 1 FROM purchase WHERE request_id = ?)`,
        )
        .bind(eventType, input.memberId, input.productId, input.requestId),
    );
    await db.batch(statements);
  } catch (error) {
    if (!isRequestIdConflict(error, "purchase")) throw error;
    const duplicate = await findSale(db, input.requestId);
    if (duplicate) return duplicate;
    throw error;
  }

  const sale = await findSale(db, input.requestId);
  if (!sale) {
    throw new DomainError("The item or member is unavailable for this sale.", 409);
  }
  return sale;
}

async function findPayment(
  db: D1Database,
  requestId: string,
): Promise<PaymentRecord | null> {
  return db
    .prepare(
      `SELECT p.payment_id, p.request_id, p.m_id, p.created_at, p.amount_cents,
              p.method, p.comment, m.balance_cents
       FROM payment p JOIN members m ON m.m_id = p.m_id
       WHERE p.request_id = ?`,
    )
    .bind(requestId)
    .first<PaymentRecord>();
}

export async function recordPayment(
  db: D1Database,
  input: PaymentInput,
): Promise<PaymentRecord> {
  if (
    !validRequestId(input.requestId) ||
    !Number.isSafeInteger(input.memberId) ||
    input.memberId <= 0 ||
    !Number.isSafeInteger(input.amountCents) ||
    input.amountCents <= 0 ||
    input.amountCents > 100_000_000 ||
    !["cash", "eft", "recredit"].includes(input.method) ||
    (input.comment !== null && input.comment.length > 128)
  ) {
    throw new DomainError("Invalid payment details.");
  }

  const existing = await findPayment(db, input.requestId);
  if (existing) return existing;

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO payment (request_id, m_id, amount_cents, method, comment)
           SELECT ?, m.m_id, ?, ?, ?
           FROM members m
           WHERE m.m_id = ?`,
        )
        .bind(
          input.requestId,
          input.amountCents,
          input.method,
          input.comment,
          input.memberId,
        ),
      db
        .prepare(
          `UPDATE members
           SET balance_cents = balance_cents - ?
           WHERE m_id = ? AND EXISTS (
             SELECT 1 FROM payment WHERE request_id = ?
           )`,
        )
        .bind(input.amountCents, input.memberId, input.requestId),
      db
        .prepare(
          `INSERT INTO journal (event_type, member_id, comment)
           SELECT 500, ?, 'Payment recorded'
           WHERE EXISTS (SELECT 1 FROM payment WHERE request_id = ?)`,
        )
        .bind(input.memberId, input.requestId),
    ]);
  } catch (error) {
    if (!isRequestIdConflict(error, "payment")) throw error;
    const duplicate = await findPayment(db, input.requestId);
    if (duplicate) return duplicate;
    throw error;
  }

  const payment = await findPayment(db, input.requestId);
  if (!payment) throw new DomainError("The member is unavailable for payment.", 409);
  return payment;
}

async function findRestock(
  db: D1Database,
  requestId: string,
): Promise<RestockRecord | null> {
  return db
    .prepare(
      `SELECT r.restock_id, r.request_id, r.prod_id, i.name AS product_name,
              r.price_cents, r.qty, r.created_at, i.stock
       FROM restock r JOIN item i ON i.prod_id = r.prod_id
       WHERE r.request_id = ?`,
    )
    .bind(requestId)
    .first<RestockRecord>();
}

export async function recordRestock(
  db: D1Database,
  input: RestockInput,
): Promise<RestockRecord> {
  if (
    !validRequestId(input.requestId) ||
    !Number.isSafeInteger(input.productId) ||
    input.productId <= 0 ||
    !Number.isSafeInteger(input.quantity) ||
    input.quantity <= 0 ||
    input.quantity > 1_000_000 ||
    !Number.isSafeInteger(input.unitCostCents) ||
    input.unitCostCents < 0 ||
    input.unitCostCents > 100_000_000
  ) {
    throw new DomainError("Invalid restock details.");
  }

  const existing = await findRestock(db, input.requestId);
  if (existing) return existing;

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO restock (request_id, prod_id, price_cents, qty)
           SELECT ?, prod_id, ?, ? FROM item WHERE prod_id = ?`,
        )
        .bind(
          input.requestId,
          input.unitCostCents,
          input.quantity,
          input.productId,
        ),
      db
        .prepare(
          `UPDATE item
           SET active = CASE
                 WHEN stock < 0 AND stock + ? > 0 THEN 1 ELSE active
               END,
               stock = stock + ?
           WHERE prod_id = ? AND EXISTS (
             SELECT 1 FROM restock WHERE request_id = ?
           )`,
        )
        .bind(input.quantity, input.quantity, input.productId, input.requestId),
      db
        .prepare(
          `INSERT INTO journal (event_type, product_id, comment)
           SELECT 402, ?, 'Stock restocked'
           WHERE EXISTS (SELECT 1 FROM restock WHERE request_id = ?)`,
        )
        .bind(input.productId, input.requestId),
    ]);
  } catch (error) {
    if (!isRequestIdConflict(error, "restock")) throw error;
    const duplicate = await findRestock(db, input.requestId);
    if (duplicate) return duplicate;
    throw error;
  }

  const restock = await findRestock(db, input.requestId);
  if (!restock) throw new DomainError("The product is unavailable for restocking.", 409);
  return restock;
}
