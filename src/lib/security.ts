import type { MiddlewareHandler } from "hono";
import type { AppBindings, AppUser, Env } from "../types";

interface AccessIdentity {
  email: string;
  subject: string;
  name: string;
}

interface AccessJwk extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

interface CachedJwks {
  keys: AccessJwk[];
  expiresAt: number;
}

interface AccessClaims extends Record<string, unknown> {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  sub?: unknown;
  email?: unknown;
  name?: unknown;
}

const jwksCache = new Map<string, CachedJwks>();
const jwksCacheMs = 10 * 60 * 1000;
const csrfLifetimeSeconds = 2 * 60 * 60;

function bytesToArrayBuffer(value: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(value.byteLength);
  new Uint8Array(buffer).set(value);
  return buffer;
}

export class AccessVerificationUnavailableError extends Error {
  constructor() {
    super("Cloudflare Access identity keys are unavailable");
    this.name = "AccessVerificationUnavailableError";
  }
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

function decodeJsonSegment(value: string): Record<string, unknown> | null {
  const bytes = decodeBase64Url(value);
  if (!bytes) return null;
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function normalizedTeamDomain(teamDomain: string): string | null {
  const domain = teamDomain.trim().replace(/^https:\/\//i, "").replace(/\/+$/, "");
  return /^[A-Za-z0-9.-]+$/.test(domain) ? domain.toLowerCase() : null;
}

async function fetchJwks(
  issuer: string,
  fetcher: typeof fetch,
  forceRefresh = false,
): Promise<AccessJwk[]> {
  const cached = jwksCache.get(issuer);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) return cached.keys;

  let response: Response;
  try {
    response = await fetcher(`${issuer}/cdn-cgi/access/certs`);
  } catch {
    throw new AccessVerificationUnavailableError();
  }
  if (!response.ok) throw new AccessVerificationUnavailableError();

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AccessVerificationUnavailableError();
  }
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("keys" in payload) ||
    !Array.isArray(payload.keys)
  ) {
    throw new AccessVerificationUnavailableError();
  }
  const keys = payload.keys.filter(
    (key): key is AccessJwk =>
      typeof key === "object" &&
      key !== null &&
      "kid" in key &&
      typeof key.kid === "string" &&
      key.kid.length > 0,
  );
  if (keys.length === 0) throw new AccessVerificationUnavailableError();

  jwksCache.set(issuer, { keys, expiresAt: Date.now() + jwksCacheMs });
  return keys;
}

function audienceMatches(audience: unknown, expected: string): boolean {
  if (typeof audience === "string") return audience === expected;
  return Array.isArray(audience) && audience.includes(expected);
}

export async function verifyAccessToken(
  token: string,
  teamDomain: string,
  audience: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  fetcher: typeof fetch = fetch,
): Promise<AccessIdentity | null> {
  if (token.length === 0 || token.length > 16_384) return null;
  const domain = normalizedTeamDomain(teamDomain);
  if (!domain || audience.trim() === "") return null;

  const segments = token.split(".");
  if (segments.length !== 3) return null;
  const [encodedHeader, encodedClaims, encodedSignature] = segments;
  const header = decodeJsonSegment(encodedHeader);
  const claims = decodeJsonSegment(encodedClaims) as AccessClaims | null;
  const signature = decodeBase64Url(encodedSignature);
  if (
    !header ||
    !claims ||
    !signature ||
    header.alg !== "RS256" ||
    typeof header.kid !== "string" ||
    claims.iss !== `https://${domain}` ||
    !audienceMatches(claims.aud, audience) ||
    typeof claims.exp !== "number" ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= nowSeconds ||
    (typeof claims.nbf === "number" && claims.nbf > nowSeconds + 30) ||
    typeof claims.email !== "string" ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0
  ) {
    return null;
  }

  const email = claims.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;

  const issuer = `https://${domain}`;
  let keys = await fetchJwks(issuer, fetcher);
  let jwk = keys.find((key) => key.kid === header.kid);
  if (!jwk) {
    keys = await fetchJwks(issuer, fetcher, true);
    jwk = keys.find((key) => key.kid === header.kid);
  }
  if (!jwk || (jwk.alg && jwk.alg !== "RS256") || (jwk.use && jwk.use !== "sig")) {
    return null;
  }

  let valid: boolean;
  try {
    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      bytesToArrayBuffer(signature),
      new TextEncoder().encode(`${encodedHeader}.${encodedClaims}`),
    );
  } catch {
    return null;
  }
  if (!valid) return null;

  return {
    email,
    subject: claims.sub,
    name:
      typeof claims.name === "string" && claims.name.trim() !== ""
        ? claims.name.trim().slice(0, 80)
        : email,
  };
}

export function clearAccessKeyCacheForTests(): void {
  jwksCache.clear();
}

async function registerInitialAdmin(
  env: Env,
  identity: AccessIdentity,
): Promise<void> {
  if (
    !env.BOOTSTRAP_EMAIL ||
    identity.email !== env.BOOTSTRAP_EMAIL.trim().toLowerCase()
  ) {
    return;
  }

  const bootstrapState = await env.DB.prepare(
    "SELECT state_value FROM app_state WHERE state_key = 'initial_admin_created'",
  ).first<{ state_value: string }>();
  if (bootstrapState?.state_value !== "0") return;

  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR IGNORE INTO users (email, display_name, role)
       SELECT ?, ?, 'admin'
       WHERE EXISTS (
         SELECT 1 FROM app_state
         WHERE state_key = 'initial_admin_created' AND state_value = '0'
       )
       AND NOT EXISTS (SELECT 1 FROM users)`,
    ).bind(identity.email, identity.name),
    env.DB.prepare(
      `UPDATE app_state
       SET state_value = '1'
       WHERE state_key = 'initial_admin_created'
         AND state_value = '0'
         AND EXISTS (SELECT 1 FROM users WHERE email = ?)`,
    ).bind(identity.email),
  ]);
}

export const requireAccessIdentity: MiddlewareHandler<AppBindings> = async (
  context,
  next,
) => {
  if (
    !context.env.CSRF_SECRET ||
    new TextEncoder().encode(context.env.CSRF_SECRET).length < 32
  ) {
    return context.text("CSRF protection is not configured.", 503);
  }
  const localEmail =
    context.env.APP_ENV === "development" &&
    ["localhost", "127.0.0.1"].includes(new URL(context.req.url).hostname)
      ? context.env.DEV_ACCESS_EMAIL?.trim().toLowerCase()
      : undefined;

  let identity: AccessIdentity | null = null;
  if (localEmail) {
    identity = { email: localEmail, subject: localEmail, name: localEmail };
  } else {
    if (!context.env.ACCESS_TEAM_DOMAIN || !context.env.ACCESS_AUD) {
      return context.text("Cloudflare Access is not configured.", 503);
    }
    const token = context.req.header("Cf-Access-Jwt-Assertion");
    if (!token) return context.text("Cloudflare Access authentication required.", 401);

    try {
      identity = await verifyAccessToken(
        token,
        context.env.ACCESS_TEAM_DOMAIN,
        context.env.ACCESS_AUD,
      );
    } catch (error) {
      if (error instanceof AccessVerificationUnavailableError) {
        console.error(error.message);
        return context.text("Identity verification is temporarily unavailable.", 503);
      }
      throw error;
    }
    if (!identity) return context.text("Invalid Cloudflare Access identity.", 401);
  }

  await registerInitialAdmin(context.env, identity);
  const user = await context.env.DB.prepare(
    `SELECT user_id, email, display_name, role, active
     FROM users WHERE email = ?`,
  )
    .bind(identity.email)
    .first<AppUser>();
  if (!user || user.active !== 1) {
    return context.text("This identity is not authorized for iChit.", 403);
  }

  context.set("user", user);
  context.set(
    "csrfToken",
    await createCsrfToken(user.email, context.env.CSRF_SECRET),
  );
  await next();
};

export function requireAdmin(): MiddlewareHandler<AppBindings> {
  return async (context, next) => {
    if (context.get("user").role !== "admin") {
      return context.text("Administrator access is required.", 403);
    }
    await next();
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function csrfKey(secret: string): Promise<CryptoKey> {
  if (new TextEncoder().encode(secret).length < 32) {
    throw new Error("CSRF_SECRET must be at least 32 bytes.");
  }
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createCsrfToken(
  email: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string> {
  const timestamp = String(nowSeconds);
  const key = await csrfKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${email.toLowerCase()}\n${timestamp}`),
  );
  return `${timestamp}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyCsrfToken(
  token: string,
  email: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const [timestampText, encodedSignature, extra] = token.split(".");
  if (!timestampText || !encodedSignature || extra !== undefined) return false;
  const timestamp = Number(timestampText);
  const signature = decodeBase64Url(encodedSignature);
  if (
    !Number.isInteger(timestamp) ||
    !signature ||
    timestamp > nowSeconds + 60 ||
    nowSeconds - timestamp > csrfLifetimeSeconds
  ) {
    return false;
  }

  const key = await csrfKey(secret);
  return crypto.subtle.verify(
    "HMAC",
    key,
    bytesToArrayBuffer(signature),
    new TextEncoder().encode(`${email.toLowerCase()}\n${timestampText}`),
  );
}

export const csrfProtection: MiddlewareHandler<AppBindings> = async (
  context,
  next,
) => {
  if (context.req.method === "GET" || context.req.method === "HEAD") {
    await next();
    return;
  }
  if (!context.env.CSRF_SECRET) {
    return context.text("CSRF protection is not configured.", 503);
  }
  const form = await context.req.parseBody();
  const token = form._csrf;
  if (
    typeof token !== "string" ||
    !(await verifyCsrfToken(
      token,
      context.get("user").email,
      context.env.CSRF_SECRET,
    ))
  ) {
    return context.text("The form expired or could not be verified. Reload and try again.", 403);
  }
  await next();
};
