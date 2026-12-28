import { describe, expect, it, vi } from "vitest";
import {
  AccessVerificationUnavailableError,
  clearAccessKeyCacheForTests,
  createCsrfToken,
  verifyAccessToken,
  verifyCsrfToken,
} from "../src/lib/security";

const issuer = "https://team.example.cloudflareaccess.com";
const audience = "test-access-audience";

function base64Url(value: Uint8Array): string {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function encodeJson(value: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

describe("Cloudflare Access JWT verification", () => {
  it("accepts a signed token with the expected issuer, audience and expiry", async () => {
    clearAccessKeyCacheForTests();
    const pair = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: Uint8Array.of(1, 0, 1),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"],
    );
    const jwk = {
      ...(await crypto.subtle.exportKey("jwk", pair.publicKey)),
      kid: "access-key-1",
      alg: "RS256",
      use: "sig",
    };
    const now = 1_800_000_000;
    const header = encodeJson({ alg: "RS256", kid: "access-key-1" });
    const payload = encodeJson({
      iss: issuer,
      aud: [audience],
      exp: now + 3600,
      nbf: now - 10,
      sub: "identity-123",
      email: "Operator@Example.com",
      name: "Test Operator",
    });
    const content = `${header}.${payload}`;
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      pair.privateKey,
      new TextEncoder().encode(content),
    );
    const token = `${content}.${base64Url(new Uint8Array(signature))}`;
    const fetcher = vi.fn(async () => Response.json({ keys: [jwk] }));

    await expect(
      verifyAccessToken(token, "team.example.cloudflareaccess.com", audience, now, fetcher),
    ).resolves.toEqual({
      email: "operator@example.com",
      subject: "identity-123",
      name: "Test Operator",
    });
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("rejects a wrong audience, expired token, and a modified signature", async () => {
    clearAccessKeyCacheForTests();
    const pair = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: Uint8Array.of(1, 0, 1),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"],
    );
    const jwk = {
      ...(await crypto.subtle.exportKey("jwk", pair.publicKey)),
      kid: "key-2",
    };
    const now = 1_800_000_000;
    const header = encodeJson({ alg: "RS256", kid: "key-2" });
    const payload = encodeJson({
      iss: issuer,
      aud: audience,
      exp: now - 1,
      sub: "identity-123",
      email: "operator@example.com",
    });
    const content = `${header}.${payload}`;
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      pair.privateKey,
      new TextEncoder().encode(content),
    );
    const signedToken = `${content}.${base64Url(new Uint8Array(signature))}`;
    const fetcher = vi.fn(async () => Response.json({ keys: [jwk] }));

    await expect(
      verifyAccessToken(signedToken, "team.example.cloudflareaccess.com", "wrong-aud", now, fetcher),
    ).resolves.toBeNull();
    await expect(
      verifyAccessToken(signedToken, "team.example.cloudflareaccess.com", audience, now, fetcher),
    ).resolves.toBeNull();

    const validPayload = encodeJson({
      iss: issuer,
      aud: audience,
      exp: now + 3600,
      sub: "identity-123",
      email: "operator@example.com",
    });
    const forgedContent = `${header}.${validPayload}`;
    await expect(
      verifyAccessToken(
        `${forgedContent}.${base64Url(new Uint8Array(signature))}`,
        "team.example.cloudflareaccess.com",
        audience,
        now,
        fetcher,
      ),
    ).resolves.toBeNull();
  });

  it("surfaces unavailable Access keys as an infrastructure error", async () => {
    clearAccessKeyCacheForTests();
    const token = `${encodeJson({ alg: "RS256", kid: "missing" })}.${encodeJson({
      iss: issuer,
      aud: audience,
      exp: 1_900_000_000,
      sub: "identity-123",
      email: "operator@example.com",
    })}.${base64Url(Uint8Array.of(1, 2, 3, 4, 5, 6))}`;
    const fetcher = vi.fn(async () => new Response("unavailable", { status: 503 }));

    await expect(
      verifyAccessToken(
        token,
        "team.example.cloudflareaccess.com",
        audience,
        1_800_000_000,
        fetcher,
      ),
    ).rejects.toBeInstanceOf(AccessVerificationUnavailableError);
  });
});

describe("CSRF token verification", () => {
  it("binds tokens to the identity and expiry", async () => {
    const now = 1_800_000_000;
    const secret = "test-csrf-secret-is-at-least-32-bytes";
    const token = await createCsrfToken("operator@example.com", secret, now);

    await expect(
      verifyCsrfToken(token, "operator@example.com", secret, now + 1),
    ).resolves.toBe(true);
    await expect(
      verifyCsrfToken(token, "other@example.com", secret, now + 1),
    ).resolves.toBe(false);
    await expect(
      verifyCsrfToken(token, "operator@example.com", secret, now + 7201),
    ).resolves.toBe(false);
    await expect(
      createCsrfToken("operator@example.com", "weak", now),
    ).rejects.toThrow("at least 32 bytes");
  });
});
