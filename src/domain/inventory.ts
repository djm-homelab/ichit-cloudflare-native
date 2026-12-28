import { DomainError } from "./finance";

export interface CountInput {
  productId: number;
  quantity: number;
}

export interface WriteOffInput {
  requestId: string;
  productId: number;
  quantity: number;
  comment: string | null;
}

export interface InventoryAdjustmentRecord {
  adjustment_id: number;
  request_id: string;
  prod_id: number;
  kind: "writeoff" | "count";
  previous_stock: number;
  new_stock: number;
  quantity: number;
  comment: string | null;
  created_at: string;
}

type AdjustmentInput =
  | { kind: "count"; productId: number; quantity: number }
  | { kind: "writeoff"; productId: number; quantity: number; comment: string | null };

function validRequestId(requestId: string): boolean {
  return /^[A-Za-z0-9-]{8,80}$/.test(requestId);
}

function validProductId(productId: number): boolean {
  return Number.isSafeInteger(productId) && productId > 0;
}

async function findAdjustments(
  db: D1Database,
  requestId: string,
): Promise<InventoryAdjustmentRecord[]> {
  const result = await db
    .prepare(
      `SELECT adjustment_id, request_id, prod_id, kind, previous_stock,
              new_stock, quantity, comment, created_at
       FROM inventory_adjustment WHERE request_id = ? ORDER BY prod_id`,
    )
    .bind(requestId)
    .all<InventoryAdjustmentRecord>();
  return result.results;
}

async function saveAdjustments(
  db: D1Database,
  requestId: string,
  adjustments: AdjustmentInput[],
): Promise<InventoryAdjustmentRecord[]> {
  const existing = await findAdjustments(db, requestId);
  if (existing.length > 0) return existing;

  const statements = adjustments.flatMap((adjustment) => {
    const insert =
      adjustment.kind === "count"
        ? db
            .prepare(
              `INSERT INTO inventory_adjustment
                 (request_id, prod_id, kind, previous_stock, new_stock, quantity)
               SELECT ?, i.prod_id, 'count', i.stock, ?, ABS(i.stock - ?)
               FROM item i
               WHERE i.prod_id = ? AND i.stocktaken = 1 AND i.stock != ?`,
            )
            .bind(
              requestId,
              adjustment.quantity,
              adjustment.quantity,
              adjustment.productId,
              adjustment.quantity,
            )
        : db
            .prepare(
              `INSERT INTO inventory_adjustment
                 (request_id, prod_id, kind, previous_stock, new_stock, quantity, comment)
               SELECT ?, i.prod_id, 'writeoff', i.stock, i.stock - ?, ?, ?
               FROM item i WHERE i.prod_id = ?`,
            )
            .bind(
              requestId,
              adjustment.quantity,
              adjustment.quantity,
              adjustment.comment,
              adjustment.productId,
            );
    const update =
      adjustment.kind === "count"
        ? db
            .prepare(
              `UPDATE item
               SET stock = (
                     SELECT new_stock FROM inventory_adjustment
                     WHERE request_id = ? AND prod_id = ?
                   ),
                   active = CASE
                     WHEN (
                       SELECT new_stock FROM inventory_adjustment
                       WHERE request_id = ? AND prod_id = ?
                     ) > 0 AND active = 0 THEN 1
                     ELSE active
                   END
               WHERE prod_id = ? AND EXISTS (
                 SELECT 1 FROM inventory_adjustment
                 WHERE request_id = ? AND prod_id = ?
               )`,
            )
            .bind(
              requestId,
              adjustment.productId,
              requestId,
              adjustment.productId,
              adjustment.productId,
              requestId,
              adjustment.productId,
            )
        : db
            .prepare(
              `UPDATE item
               SET stock = (
                 SELECT new_stock FROM inventory_adjustment
                 WHERE request_id = ? AND prod_id = ?
               )
               WHERE prod_id = ? AND EXISTS (
                 SELECT 1 FROM inventory_adjustment
                 WHERE request_id = ? AND prod_id = ?
               )`,
            )
            .bind(
              requestId,
              adjustment.productId,
              adjustment.productId,
              requestId,
              adjustment.productId,
            );
    const journal =
      adjustment.kind === "count"
        ? db
            .prepare(
              `INSERT INTO journal (event_type, product_id, comment)
               SELECT CASE WHEN new_stock > previous_stock THEN 403 ELSE 404 END,
                      prod_id,
                      'Count activity completed. Discrepancy of '
                        || (new_stock - previous_stock)
                        || ' found. New stock level is ' || new_stock
               FROM inventory_adjustment
               WHERE request_id = ? AND prod_id = ?`,
            )
            .bind(requestId, adjustment.productId)
        : db
            .prepare(
              `INSERT INTO journal (event_type, product_id, comment)
               SELECT 401, prod_id, quantity || ' written off: ' || COALESCE(comment, '')
               FROM inventory_adjustment
               WHERE request_id = ? AND prod_id = ?`,
            )
            .bind(requestId, adjustment.productId);
    return [insert, update, journal];
  });

  try {
    await db.batch(statements);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("inventory_adjustment.request_id")
    ) {
      const duplicate = await findAdjustments(db, requestId);
      if (duplicate.length > 0) return duplicate;
    }
    throw error;
  }

  return findAdjustments(db, requestId);
}

export async function recordStocktake(
  db: D1Database,
  requestId: string,
  inputs: CountInput[],
): Promise<InventoryAdjustmentRecord[]> {
  if (
    !validRequestId(requestId) ||
    inputs.length === 0 ||
    inputs.length > 100 ||
    inputs.some(
      ({ productId, quantity }) =>
        !validProductId(productId) ||
        !Number.isSafeInteger(quantity) ||
        quantity < 0 ||
        quantity > 1_000_000,
    ) ||
    new Set(inputs.map(({ productId }) => productId)).size !== inputs.length
  ) {
    throw new DomainError("Invalid stocktake details.");
  }

  const existing = await findAdjustments(db, requestId);
  if (existing.length > 0) return existing;

  const productIds = inputs.map(({ productId }) => productId);
  const placeholders = productIds.map(() => "?").join(", ");
  const available = await db
    .prepare(
      `SELECT prod_id, stock FROM item
       WHERE stocktaken = 1 AND prod_id IN (${placeholders})`,
    )
    .bind(...productIds)
    .all<{ prod_id: number; stock: number }>();
  if (available.results.length !== inputs.length) {
    throw new DomainError("One or more products are unavailable for stocktake.", 409);
  }

  const currentStock = new Map(
    available.results.map((product) => [product.prod_id, product.stock]),
  );
  const changedInputs = inputs
    .filter(({ productId, quantity }) => quantity !== currentStock.get(productId))
    .map(({ productId, quantity }) => ({ kind: "count" as const, productId, quantity }));
  if (changedInputs.length === 0) throw new DomainError("No stock changes were submitted.");

  const changed = await saveAdjustments(
    db,
    requestId,
    changedInputs,
  );
  if (changed.length === 0) throw new DomainError("No stock changes were submitted.");
  return changed;
}

export async function recordWriteOff(
  db: D1Database,
  input: WriteOffInput,
): Promise<InventoryAdjustmentRecord> {
  if (
    !validRequestId(input.requestId) ||
    !validProductId(input.productId) ||
    !Number.isSafeInteger(input.quantity) ||
    input.quantity <= 0 ||
    input.quantity > 1_000_000 ||
    (input.comment !== null && input.comment.length > 128)
  ) {
    throw new DomainError("Invalid write-off details.");
  }
  const [result] = await saveAdjustments(db, input.requestId, [
    {
      kind: "writeoff",
      productId: input.productId,
      quantity: input.quantity,
      comment: input.comment,
    },
  ]);
  if (!result) throw new DomainError("The product is unavailable for write-off.", 409);
  return result;
}
