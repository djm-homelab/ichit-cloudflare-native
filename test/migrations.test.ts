import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

describe("D1 schema and reference data", () => {
  it("applies migrations with integer currency fields, constraints and reference values", async () => {
    const ranks = await env.DB.prepare("SELECT COUNT(*) AS count FROM rank").first<{ count: number }>();
    const eventTypes = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM event_types",
    ).first<{ count: number }>();
    const category = await env.DB.prepare(
      "SELECT cat_name, default_price_cents FROM category WHERE cat_id = 1",
    ).first<{ cat_name: string; default_price_cents: number }>();
    const problems = await env.DB.prepare("PRAGMA foreign_key_check").all();

    expect(ranks?.count).toBe(13);
    expect(eventTypes?.count).toBe(25);
    expect(category).toEqual({ cat_name: "General", default_price_cents: 0 });
    expect(problems.results).toEqual([]);
  });
});
