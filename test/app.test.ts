import { createExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src";
import { clearAccessKeyCacheForTests } from "../src/lib/security";
import { clearApplicationData, createFixtures } from "./helpers";

const audience = "test-access-audience";
let privateKey: CryptoKey;
let publicJwk: JsonWebKey & { kid: string; alg: string; use: string };

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function encodeJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

async function accessToken(
  email: string,
  name: string,
  tokenAudience = audience,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: "RS256", kid: publicJwk.kid });
  const payload = encodeJson({
    iss: "https://team.example.cloudflareaccess.com",
    aud: tokenAudience,
    exp: now + 3600,
    sub: `subject-${email}`,
    email,
    name,
  });
  const content = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(content),
  );
  return `${content}.${base64Url(new Uint8Array(signature))}`;
}

async function request(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: URLSearchParams;
    emailHeader?: string;
  } = {},
): Promise<Response> {
  const headers = new Headers();
  if (options.token) headers.set("Cf-Access-Jwt-Assertion", options.token);
  if (options.emailHeader) {
    headers.set("Cf-Access-Authenticated-User-Email", options.emailHeader);
  }
  if (options.body) headers.set("Content-Type", "application/x-www-form-urlencoded");
  const ctx = createExecutionContext();
  return worker.fetch(
    new Request(`https://app.example.com${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body,
    }),
    env,
    ctx,
  );
}

function installJwksResponse(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ keys: [publicJwk] })),
  );
}

async function pageCsrfToken(response: Response): Promise<string> {
  const html = await response.text();
  const token = /name="_csrf" value="([^"]+)"/.exec(html)?.[1];
  if (!token) throw new Error("The application page did not render a CSRF token.");
  return token;
}

beforeAll(async () => {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: Uint8Array.of(1, 0, 1),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  privateKey = keyPair.privateKey;
  publicJwk = {
    ...(await crypto.subtle.exportKey("jwk", keyPair.publicKey)),
    kid: "app-test-key",
    alg: "RS256",
    use: "sig",
  };
});

beforeEach(async () => {
  clearAccessKeyCacheForTests();
  installJwksResponse();
  await clearApplicationData();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("protected application routes", () => {
  it("requires a verified Cloudflare Access identity and does not trust email headers", async () => {
    const noIdentity = await request("/app");
    expect(noIdentity.status).toBe(401);

    const forgedEmail = await request("/app", { emailHeader: "owner@example.com" });
    expect(forgedEmail.status).toBe(401);
  });

  it("bootstraps only the configured first admin and serves private pages with security headers", async () => {
    const token = await accessToken("owner@example.com", "Club Owner");
    const response = await request("/app", { token });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store, private");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(await response.text()).toContain("Good to see you, Club.");
    expect(
      await env.DB.prepare("SELECT email, role FROM users").first(),
    ).toEqual({ email: "owner@example.com", role: "admin" });
  });

  it("requires a CSRF token for state changes and blocks unconfigured identities", async () => {
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const forbiddenToken = await accessToken("unknown@example.com", "Unknown User");

    const noCsrf = await request("/app/categories", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({ name: "Bar", default_price: "0.00" }),
    });
    expect(noCsrf.status).toBe(403);

    const unknown = await request("/app", { token: forbiddenToken });
    expect(unknown.status).toBe(403);
  });

  it("lets admins manage roles and audits access changes atomically", async () => {
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const operatorToken = await accessToken("operator@example.com", "Bar Operator");
    const addUserPage = await request("/app/users", { token: ownerToken });
    const csrf = await pageCsrfToken(addUserPage);
    const addUserResponse = await request("/app/users", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({
        _csrf: csrf,
        email: "operator@example.com",
        display_name: "Bar Operator",
        role: "operator",
      }),
    });
    expect(addUserResponse.status).toBe(303);

    const operatorResponse = await request("/app", { token: operatorToken });
    expect(operatorResponse.status).toBe(200);
    expect(await operatorResponse.text()).toContain("Bar Operator");
    const operatorAdminPage = await request("/app/users", { token: operatorToken });
    expect(operatorAdminPage.status).toBe(403);
    expect((await request("/app/billing", { token: operatorToken })).status).toBe(403);

    const ownerUsersPage = await request("/app/users", { token: ownerToken });
    const ownerCsrf = await pageCsrfToken(ownerUsersPage);
    await env.DB.prepare(
      `CREATE TRIGGER fail_user_audit BEFORE INSERT ON journal
       WHEN NEW.event_type = 900
       BEGIN SELECT RAISE(ABORT, 'test user audit failure'); END;`,
    ).run();
    const expectedErrorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const failedDisable = await request("/app/users/2/active", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({ _csrf: ownerCsrf, active: "0" }),
    });
    expect(failedDisable.status).toBe(500);
    expect(expectedErrorLog).toHaveBeenCalled();
    expect(
      await env.DB.prepare("SELECT active FROM users WHERE user_id = 2").first(),
    ).toEqual({ active: 1 });
    await env.DB.prepare("DROP TRIGGER fail_user_audit").run();

    const disableOperator = await request("/app/users/2/active", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({ _csrf: ownerCsrf, active: "0" }),
    });
    expect(disableOperator.status).toBe(303);
    expect(await env.DB.prepare("SELECT active FROM users WHERE user_id = 2").first()).toEqual({
      active: 0,
    });
    expect(
      await env.DB.prepare(
        "SELECT comment FROM journal WHERE comment = 'Disabled account: operator@example.com'",
      ).first(),
    ).toEqual({ comment: "Disabled account: operator@example.com" });

    const disableFinalAdmin = await request("/app/users/1/active", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({ _csrf: ownerCsrf, active: "0" }),
    });
    expect(disableFinalAdmin.status).toBe(303);
    expect(
      new URL(disableFinalAdmin.headers.get("location")!, "https://app.example.com")
        .searchParams.get("error"),
    ).toContain("cannot be changed");
    expect(await env.DB.prepare("SELECT active FROM users WHERE user_id = 1").first()).toEqual({
      active: 1,
    });
  });

  it("rejects a signed identity with an unexpected audience", async () => {
    const token = await accessToken("owner@example.com", "Club Owner", "wrong-audience");
    const response = await request("/app", { token });
    expect(response.status).toBe(401);
  });

  it("applies audited stock counts through a CSRF-protected route", async () => {
    await createFixtures({ stock: 10 });
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const page = await request("/app/stocktake", { token: ownerToken });
    const csrf = await pageCsrfToken(page);
    const response = await request("/app/stocktake", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({
        _csrf: csrf,
        request_id: "stocktake-app-0001",
        count_1: "6",
      }),
    });

    expect(response.status).toBe(303);
    expect(await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first()).toEqual({
      stock: 6,
    });
    expect(
      await env.DB.prepare("SELECT comment FROM journal WHERE event_type = 404").first(),
    ).toEqual({
      comment: "Count activity completed. Discrepancy of -4 found. New stock level is 6",
    });
  });

  it("makes write-off form retries idempotent", async () => {
    await createFixtures({ stock: 10 });
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const page = await request("/app/products", { token: ownerToken });
    const csrf = await pageCsrfToken(page);
    const body = new URLSearchParams({
      _csrf: csrf,
      request_id: "writeoff-app-request-01",
      quantity: "3",
      comment: "Damaged",
    });

    const first = await request("/app/products/1/writeoff", {
      method: "POST",
      token: ownerToken,
      body,
    });
    const retry = await request("/app/products/1/writeoff", {
      method: "POST",
      token: ownerToken,
      body,
    });

    expect(first.status).toBe(303);
    expect(retry.status).toBe(303);
    expect(await env.DB.prepare("SELECT stock FROM item WHERE prod_id = 1").first()).toEqual({
      stock: 7,
    });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 401").first(),
    ).toEqual({ count: 1 });
  });

  it("creates admin-only billing snapshots without changing account balances", async () => {
    await createFixtures({ balanceCents: 1725 });
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const page = await request("/app/billing", { token: ownerToken });
    const csrf = await pageCsrfToken(page);
    const response = await request("/app/billing", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({
        _csrf: csrf,
        request_id: "billing-app-request-01",
      }),
    });

    expect(response.status).toBe(303);
    expect(
      await env.DB.prepare("SELECT balance_cents FROM members WHERE m_id = 1").first(),
    ).toEqual({ balance_cents: 1725 });
    expect(await env.DB.prepare("SELECT balance_cents FROM billing_snapshot").first()).toEqual({
      balance_cents: 1725,
    });
    const report = await request("/app/billing/1", { token: ownerToken });
    expect(report.status).toBe(200);
    expect(await report.text()).toContain("$17.25");
  });

  it("updates member details while keeping the financial balance ledger-owned", async () => {
    await createFixtures({ balanceCents: 1725 });
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const page = await request("/app/members/1/edit", { token: ownerToken });
    const csrf = await pageCsrfToken(page);
    const response = await request("/app/members/1/edit", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({
        _csrf: csrf,
        first_name: "Updated",
        last_name: "Member",
        rank_id: "1",
        ara: "1",
        active: "0",
      }),
    });

    expect(response.status).toBe(303);
    expect(
      await env.DB.prepare(
        "SELECT first_name, active, ara, balance_cents FROM members WHERE m_id = 1",
      ).first(),
    ).toEqual({ first_name: "Updated", active: 0, ara: 1, balance_cents: 1725 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 101").first(),
    ).toEqual({ count: 1 });
    const memberPage = await request("/app/members/1", { token: ownerToken });
    const memberHtml = await memberPage.text();
    expect(memberHtml).toContain("This inactive member can still make payments");
    expect(memberHtml).toContain("Record a payment");
    expect(memberHtml).not.toContain("Record a member sale");
  });

  it("applies fortnightly subscriptions only once from the admin billing page", async () => {
    await createFixtures({ balanceCents: 400 });
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const page = await request("/app/billing", { token: ownerToken });
    const csrf = await pageCsrfToken(page);
    const body = new URLSearchParams({
      _csrf: csrf,
      request_id: "subscription-app-request-01",
    });

    const first = await request("/app/subscriptions", {
      method: "POST",
      token: ownerToken,
      body,
    });
    const retry = await request("/app/subscriptions", {
      method: "POST",
      token: ownerToken,
      body,
    });

    expect(first.status).toBe(303);
    expect(retry.status).toBe(303);
    expect(await env.DB.prepare("SELECT balance_cents FROM members WHERE m_id = 1").first())
      .toEqual({ balance_cents: 900 });
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM subscription_run").first())
      .toEqual({ count: 1 });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 600").first(),
    ).toEqual({ count: 1 });
  });

  it("edits product details without bypassing audited stock controls", async () => {
    await createFixtures({ stock: 10 });
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const page = await request("/app/products/1/edit", { token: ownerToken });
    const csrf = await pageCsrfToken(page);
    const response = await request("/app/products/1/edit", {
      method: "POST",
      token: ownerToken,
      body: new URLSearchParams({
        _csrf: csrf,
        name: "Updated product",
        category: "1",
        price: "3.25",
        active: "0",
        stocktaken: "0",
      }),
    });

    expect(response.status).toBe(303);
    expect(
      await env.DB.prepare(
        "SELECT name, active, price_cents, stock, stocktaken FROM item WHERE prod_id = 1",
      ).first(),
    ).toEqual({
      name: "Updated product",
      active: 0,
      price_cents: 325,
      stock: 10,
      stocktaken: 0,
    });
    expect(
      await env.DB.prepare("SELECT COUNT(*) AS count FROM journal WHERE event_type = 201").first(),
    ).toEqual({ count: 1 });
  });

  it("reports weighted product costs and margins", async () => {
    await createFixtures({ priceCents: 250 });
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO restock (request_id, prod_id, price_cents, qty)
         VALUES ('margin-restock-0001', 1, 100, 1)`,
      ),
      env.DB.prepare(
        `INSERT INTO restock (request_id, prod_id, price_cents, qty)
         VALUES ('margin-restock-0002', 1, 200, 3)`,
      ),
    ]);
    const ownerToken = await accessToken("owner@example.com", "Club Owner");

    const response = await request("/app/reports/margins", { token: ownerToken });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("$1.75");
    expect(html).toContain("$2.50");
    expect(html).toContain("$0.75");
    expect(html).toContain("30.0%");
  });

  it("filters the journal by event type and rejects impossible dates", async () => {
    await createFixtures();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO journal (event_type, member_id, comment) VALUES (101, 1, 'Member changed')",
      ),
      env.DB.prepare(
        "INSERT INTO journal (event_type, product_id, comment) VALUES (401, 1, 'Count adjustment')",
      ),
    ]);
    const ownerToken = await accessToken("owner@example.com", "Club Owner");
    const today = new Date().toISOString().slice(0, 10);
    const filtered = await request(
      `/app/reports/journal?from=${today}&to=${today}&event=401`,
      { token: ownerToken },
    );
    const filteredHtml = await filtered.text();

    expect(filtered.status).toBe(200);
    expect(filteredHtml).toContain("Count adjustment");
    expect(filteredHtml).not.toContain("Member changed");

    const invalid = await request("/app/reports/journal?from=2025-02-30&to=2025-02-30", {
      token: ownerToken,
    });
    expect(invalid.status).toBe(200);
    expect(await invalid.text()).toContain("Choose valid dates and filters.");
  });

  it("shows reconciled account and inventory totals", async () => {
    await createFixtures({ balanceCents: 1000, stock: 10, priceCents: 250 });
    const ownerToken = await accessToken("owner@example.com", "Club Owner");

    const response = await request("/app/reports", { token: ownerToken });
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("$10.00");
    expect(html).toContain("$25.00");
  });
});
