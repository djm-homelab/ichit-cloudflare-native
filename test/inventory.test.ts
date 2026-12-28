import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { DomainError } from "../src/domain/finance";
import { recordStocktake, recordWriteOff } from "../src/domain/inventory";
import { clearApplicationData, createFixtures } from "./helpers";

describe("D1 inventory adjustments", () => {
  beforeEach(async () => {
    await clearApplicationData();
  });

  it("applies stock counts and replays repeated submissions without duplicate history", async () => {
    await createFixtures({ stock: 10 });
    const input = [{ productId: 1, quantity: 6 }];

    const first = await recordStocktake(env.DB, "count-request-0001", input);
    const replay = await recordStocktake(env.DB, "count-request-0001", input);

    expect(first).toEqual(replay);
    expect(first[0]).toMatchObject({
      kind: "count",
      previous_stock: 10,
      new_stock: 6,
      quantity: 4,
    });
    expect(await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first()).toEqual({
      stock: 6,
    });
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 404").first())
      .toEqual({ count: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM inventory_adjustment").first(),
    ).toEqual({ count: 1 });
  });

  it("reactivates an inactive product when a count finds positive stock", async () => {
    await createFixtures({ active: 0, stock: -2 });

    const result = await recordStocktake(env.DB, "count-request-0002", [
      { productId: 1, quantity: 3 },
    ]);

    expect(result[0]).toMatchObject({ previous_stock: -2, new_stock: 3, quantity: 5 });
    expect(await env.DB.prepare("SELECT active, stock FROM item WHERE prod_id = 1").first())
      .toEqual({ active: 1, stock: 3 });
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 403").first())
      .toEqual({ count: 1 });
  });

  it("records a write-off and prevents duplicate stock deductions", async () => {
    await createFixtures({ stock: 10 });
    const input = {
      requestId: "writeoff-request-01",
      productId: 1,
      quantity: 12,
      comment: "Damaged stock",
    };

    const first = await recordWriteOff(env.DB, input);
    const replay = await recordWriteOff(env.DB, input);

    expect(first).toEqual(replay);
    expect(first).toMatchObject({ previous_stock: 10, new_stock: -2, quantity: 12 });
    expect(await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first()).toEqual({
      stock: -2,
    });
    expect(await env.DB.prepare("SELECT comment FROM journal WHERE event_type = 401").first())
      .toEqual({ comment: "12 written off: Damaged stock" });
  });

  it("rolls back all count changes if a journal write fails", async () => {
    await createFixtures({ stock: 10 });
    await env.DB.prepare(
      `INSERT INTO item (prod_id, name, category, price_cents, stock)
       VALUES (2, 'Second product', 1, 100, 5)`,
    ).run();
    await env.DB.prepare(
      `CREATE TRIGGER fail_second_count BEFORE INSERT ON journal
       WHEN NEW.event_type = 404 AND NEW.product_id = 2
       BEGIN SELECT RAISE(ABORT, 'test count journal failure'); END;`,
    ).run();

    await expect(
      recordStocktake(env.DB, "count-request-0003", [
        { productId: 1, quantity: 8 },
        { productId: 2, quantity: 3 },
      ]),
    ).rejects.toThrow("test count journal failure");

    expect(await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first()).toEqual({
      stock: 10,
    });
    expect(await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 2").first()).toEqual({
      stock: 5,
    });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM inventory_adjustment").first(),
    ).toEqual({ count: 0 });
    await env.DB.prepare("DROP TRIGGER fail_second_count").run();
  });

  it("rejects unchanged and invalid stocktake submissions", async () => {
    await createFixtures({ stock: 10 });

    await expect(
      recordStocktake(env.DB, "count-request-0004", [{ productId: 1, quantity: 10 }]),
    ).rejects.toBeInstanceOf(DomainError);
    await expect(
      recordStocktake(env.DB, "count-request-0005", [{ productId: 1, quantity: -1 }]),
    ).rejects.toBeInstanceOf(DomainError);
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM inventory_adjustment").first(),
    ).toEqual({ count: 0 });
  });
});
