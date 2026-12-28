import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import {
  generateBillingSnapshot,
  getBillingActivity,
  getBillingBalances,
} from "../src/domain/billing";
import { recordPayment, recordSale } from "../src/domain/finance";
import { clearApplicationData, createFixtures } from "./helpers";

describe("D1 billing snapshots", () => {
  beforeEach(async () => {
    await clearApplicationData();
  });

  it("captures immutable balances and replays repeated generation requests", async () => {
    await createFixtures({ balanceCents: 1275 });
    const first = await generateBillingSnapshot(env.DB, "billing-request-0001");

    await env.DB.prepare("UPDATE members SET balance_cents = 0 WHERE m_id = 1").run();
    const replay = await generateBillingSnapshot(env.DB, "billing-request-0001");

    expect(replay).toEqual(first);
    expect(await getBillingBalances(env.DB, first.run_id)).toMatchObject([
      {
        member_id: 1,
        first_name: "Test",
        last_name: "Member",
        balance_cents: 1275,
      },
    ]);
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM billing_run").first(),
    ).toEqual({ count: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 700").first(),
    ).toEqual({ count: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 701").first(),
    ).toEqual({ count: 1 });
  });

  it("uses the previous run as the next billing period boundary", async () => {
    await createFixtures();
    const first = await generateBillingSnapshot(env.DB, "billing-request-0002");
    await env.DB.prepare("UPDATE members SET balance_cents = 2000 WHERE m_id = 1").run();

    const second = await generateBillingSnapshot(env.DB, "billing-request-0003");

    expect(second.period_start).toBe(first.created_at);
    expect(await getBillingBalances(env.DB, second.run_id)).toMatchObject([
      { member_id: 1, balance_cents: 2000 },
    ]);
  });

  it("lists purchases and payments in a member statement", async () => {
    await createFixtures({ balanceCents: 1000 });
    await recordSale(env.DB, {
      requestId: "sale-bill-request-01",
      productId: 1,
      quantity: 1,
      saleType: "member",
      memberId: 1,
    });
    await recordPayment(env.DB, {
      requestId: "payment-bill-request-01",
      memberId: 1,
      amountCents: 50,
      method: "eft",
      comment: "Bank transfer",
    });
    const run = await generateBillingSnapshot(env.DB, "billing-request-0005");

    const activity = await getBillingActivity(env.DB, run, 1, 1);

    expect(activity.hasMore).toBe(false);
    expect(activity.rows.map((row) => row.activity_type)).toContain("Purchase");
    expect(activity.rows.map((row) => row.activity_type)).toContain("Payment");
    expect(activity.rows.find((row) => row.activity_type === "Purchase")).toMatchObject({
      description: "Test product",
      amount_cents: 250,
      quantity: 1,
    });
    expect(activity.rows.find((row) => row.activity_type === "Payment")).toMatchObject({
      description: "eft: Bank transfer",
      amount_cents: 50,
    });
  });

  it("paginates statement history in bounded pages", async () => {
    await createFixtures();
    await env.DB.batch(
      Array.from({ length: 101 }, (_, index) =>
        env.DB.prepare(
          "INSERT INTO journal (event_type, member_id, comment) VALUES (101, 1, ?)",
        ).bind(`Update ${index}`),
      ),
    );
    const run = await generateBillingSnapshot(env.DB, "billing-request-0006");

    const firstPage = await getBillingActivity(env.DB, run, 1, 1);
    const secondPage = await getBillingActivity(env.DB, run, 1, 2);

    expect(firstPage.rows).toHaveLength(100);
    expect(firstPage.hasMore).toBe(true);
    expect(secondPage.rows).toHaveLength(1);
    expect(secondPage.hasMore).toBe(false);
  });

  it("rolls back the run and balance snapshots if journal recording fails", async () => {
    await createFixtures();
    await env.DB.prepare(
      `CREATE TRIGGER fail_billing_snapshot BEFORE INSERT ON journal
       WHEN NEW.event_type = 701
       BEGIN SELECT RAISE(ABORT, 'test billing journal failure'); END;`,
    ).run();

    await expect(
      generateBillingSnapshot(env.DB, "billing-request-0004"),
    ).rejects.toThrow("test billing journal failure");

    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM billing_run").first()).toEqual({
      count: 0,
    });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM billing_snapshot").first(),
    ).toEqual({ count: 0 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 700").first(),
    ).toEqual({ count: 0 });
    await env.DB.prepare("DROP TRIGGER fail_billing_snapshot").run();
  });
});
