export interface ProductMargin {
  prod_id: number;
  name: string;
  cat_name: string;
  sale_price_cents: number;
  average_cost_cents: number | null;
}

export async function getProductMargins(db: D1Database): Promise<ProductMargin[]> {
  const result = await db
    .prepare(
      `SELECT i.prod_id, i.name, c.cat_name, i.price_cents AS sale_price_cents,
              CASE WHEN SUM(r.qty) > 0
                THEN CAST(ROUND(SUM(r.price_cents * r.qty) * 1.0 / SUM(r.qty)) AS INTEGER)
                ELSE NULL
              END AS average_cost_cents
       FROM item i
       JOIN category c ON c.cat_id = i.category
       LEFT JOIN restock r ON r.prod_id = i.prod_id
       GROUP BY i.prod_id
       ORDER BY c.cat_name, i.name
       LIMIT 250`,
    )
    .all<ProductMargin>();
  return result.results;
}
