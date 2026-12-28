import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { DomainError, recordPayment, recordRestock, recordSale } from "../src/domain/finance";
import { clearApplicationData, createFixtures } from "./helpers";

describe("D1 transaction workflows", () => {
  beforeEach(async () => {
    await clearApplicationData();
  });

  it("records a member sale as one balance, stock, purchase and journal change", async () => {
    await createFixtures({ stock: 3, balanceCents: 400 });

    const sale = await recordSale(env.DB, {
      requestId: "sale-request-0001",
      productId: 1,
      quantity: 2,
      saleType: "member",
      memberId: 1,
    });

    expect(sale.total_cents).toBe(500);
    expect(sale.balance_cents).toBe(900);
    expect(
      await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first(),
    ).toEqual({ stock: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM purchase").first(),
    ).toEqual({ count: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 400").first(),
    ).toEqual({ count: 1 });
  });

  it("is idempotent when the same sale request is submitted more than once", async () => {
    await createFixtures({ stock: 2, balanceCents: 500 });
    const input = {
      requestId: "sale-request-0002",
      productId: 1,
      quantity: 1,
      saleType: "member" as const,
      memberId: 1,
    };

    const [first, second] = await Promise.all([
      recordSale(env.DB, input),
      recordSale(env.DB, input),
    ]);

    expect(first.purchase_id).toBe(second.purchase_id);
    expect(
      await env.DB.prepare("SELECT balance_cents FROM members WHERE m_id = 1").first(),
    ).toEqual({ balance_cents: 750 });
    expect(
      await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first(),
    ).toEqual({ stock: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM purchase").first(),
    ).toEqual({ count: 1 });
  });

  it("rolls back the entire batch when a later journal write fails", async () => {
    await createFixtures({ stock: 4, balanceCents: 700 });
    await env.DB.prepare(
      `CREATE TRIGGER fail_sale_journal BEFORE INSERT ON journal
       WHEN NEW.event_type = 400
       BEGIN SELECT RAISE(ABORT, 'test journal failure'); END;`,
    ).run();

    await expect(
      recordSale(env.DB, {
        requestId: "sale-request-0003",
        productId: 1,
        quantity: 1,
        saleType: "member",
        memberId: 1,
      }),
    ).rejects.toThrow("test journal failure");

    expect(
      await env.DB.prepare("SELECT balance_cents FROM members WHERE m_id = 1").first(),
    ).toEqual({ balance_cents: 700 });
    expect(
      await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first(),
    ).toEqual({ stock: 4 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM purchase").first(),
    ).toEqual({ count: 0 });
    await env.DB.prepare("DROP TRIGGER fail_sale_journal").run();
  });

  it("rejects an inactive member without changing stock or creating a sale", async () => {
    await createFixtures({ memberActive: 0, stock: 5 });

    await expect(
      recordSale(env.DB, {
        requestId: "sale-request-0004",
        productId: 1,
        quantity: 1,
        saleType: "member",
        memberId: 1,
      }),
    ).rejects.toMatchObject({ status: 409 });

    expect(
      await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first(),
    ).toEqual({ stock: 5 });
  });

  it("allows inactive members to make payments against outstanding balances", async () => {
    await createFixtures({ memberActive: 0, balanceCents: 700 });

    const payment = await recordPayment(env.DB, {
      requestId: "payment-inactive-001",
      memberId: 1,
      amountCents: 300,
      method: "cash",
      comment: null,
    });

    expect(payment.balance_cents).toBe(400);
    expect(
      await env.DB.prepare("SELECT balance_cents FROM members WHERE m_id = 1").first(),
    ).toEqual({ balance_cents: 400 });
  });

  it("records a payment and decreases the account balance exactly once", async () => {
    await createFixtures({ balanceCents: 1000 });
    const input = {
      requestId: "payment-request-001",
      memberId: 1,
      amountCents: 325,
      method: "eft" as const,
      comment: "Transfer",
    };

    await recordPayment(env.DB, input);
    await recordPayment(env.DB, input);

    expect(
      await env.DB.prepare("SELECT balance_cents FROM members WHERE m_id = 1").first(),
    ).toEqual({ balance_cents: 675 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM payment").first(),
    ).toEqual({ count: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 500").first(),
    ).toEqual({ count: 1 });
  });

  it("rejects zero or invalid payment amounts before writing", async () => {
    await createFixtures();
    await expect(
      recordPayment(env.DB, {
        requestId: "payment-request-002",
        memberId: 1,
        amountCents: 0,
        method: "cash",
        comment: null,
      }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM payment").first(),
    ).toEqual({ count: 0 });
  });

  it("restocks atomically and reactivates a product whose negative stock is cleared", async () => {
    await createFixtures({ stock: -2, active: 0 });

    const result = await recordRestock(env.DB, {
      requestId: "restock-request-001",
      productId: 1,
      quantity: 3,
      unitCostCents: 140,
    });

    expect(result.stock).toBe(1);
    expect(
      await env.DB.prepare("SELECT active, stock FROM item WHERE prod_id = 1").first(),
    ).toEqual({ active: 1, stock: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM restock").first(),
    ).toEqual({ count: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 402").first(),
    ).toEqual({ count: 1 });
  });
});
