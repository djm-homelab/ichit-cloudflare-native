import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { recordFortnightlySubscriptions } from "../src/domain/subscriptions";
import { clearApplicationData, createFixtures } from "./helpers";

describe("D1 subscription runs", () => {
  beforeEach(async () => {
    await clearApplicationData();
  });

  it("charges ARA members once and records a journal entry for each", async () => {
    await createFixtures({ balanceCents: 900 });
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO members
           (m_id, first_name, last_name, rank_id, active, ara, balance_cents)
         VALUES (2, 'Inactive', 'Member', 1, 0, 1, 100)`,
      ),
      env.DB.prepare(
        `INSERT INTO members
           (m_id, first_name, last_name, rank_id, active, ara, balance_cents)
         VALUES (3, 'Other', 'Member', 1, 1, 0, 250)`,
      ),
    ]);

    const first = await recordFortnightlySubscriptions(env.DB, "subs-request-0001");
    const replay = await recordFortnightlySubscriptions(env.DB, "subs-request-0001");

    expect(first).toEqual(replay);
    expect(first).toMatchObject({ amount_cents: 500, member_count: 2, total_cents: 1000 });
    expect(
      await env.DB.prepare(
        "SELECT m_id, balance_cents FROM members ORDER BY m_id",
      ).all(),
    ).toMatchObject({
      results: [
        { m_id: 1, balance_cents: 1400 },
        { m_id: 2, balance_cents: 600 },
        { m_id: 3, balance_cents: 250 },
      ],
    });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 600").first(),
    ).toEqual({ count: 2 });
  });

  it("rolls back all subscription charges if journal writing fails", async () => {
    await createFixtures({ balanceCents: 900 });
    await env.DB.prepare(
      `CREATE TRIGGER fail_subscription_journal BEFORE INSERT ON journal
       WHEN NEW.event_type = 600
       BEGIN SELECT RAISE(ABORT, 'test subscription journal failure'); END;`,
    ).run();

    await expect(
      recordFortnightlySubscriptions(env.DB, "subs-request-0002"),
    ).rejects.toThrow("test subscription journal failure");

    expect(await env.DB.prepare("SELECT balance_cents FROM members WHERE m_id = 1").first())
      .toEqual({ balance_cents: 900 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM subscription_run").first(),
    ).toEqual({ count: 0 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM subscription_charge").first(),
    ).toEqual({ count: 0 });
    await env.DB.prepare("DROP TRIGGER fail_subscription_journal").run();
  });
});
