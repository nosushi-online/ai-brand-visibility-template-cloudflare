import { withDatabase, type PostgresEnv } from "../db";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SECURE_COOKIE_NAME = "__Host-heyboss_session";
const LOCAL_COOKIE_NAME = "heyboss_session";

export type AuthenticatedSession = {
  sessionId: string;
  userId: string;
};

function cookieName(request: Request): string {
  return new URL(request.url).protocol === "https:"
    ? SECURE_COOKIE_NAME
    : LOCAL_COOKIE_NAME;
}

function readCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim() || null;
    }
  }
  return null;
}

function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function serializeCookie(request: Request, value: string, maxAgeSeconds: number): string {
  const secure = new URL(request.url).protocol === "https:";
  const name = secure ? SECURE_COOKIE_NAME : LOCAL_COOKIE_NAME;
  return [
    name + "=" + value,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=" + Math.max(0, Math.floor(maxAgeSeconds)),
    secure ? "Secure" : "",
  ].filter(Boolean).join("; ");
}

/**
 * Call only after successful server-side authentication and account checks.
 * The raw token is returned only in Set-Cookie; PostgreSQL stores its digest.
 */
export async function issueSession(
  env: PostgresEnv,
  request: Request,
  userId: string,
): Promise<{ setCookie: string; expiresAt: string }> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error("A validated user ID is required to issue a session.");
  }

  const rawToken = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const userAgent = request.headers.get("User-Agent")?.slice(0, 512) ?? null;

  await withDatabase(env, async (sql) => {
    await sql`select app.issue_auth_session(
      ${userId}::uuid,
      ${tokenHash},
      ${expiresAt}::timestamptz,
      ${userAgent}
    )`;
  });

  return {
    setCookie: serializeCookie(request, rawToken, SESSION_TTL_MS / 1000),
    expiresAt,
  };
}

/**
 * Uses a restricted database function to hash and resolve the bearer token.
 * The caller never queries auth_sessions directly or supplies a user ID.
 */
export async function resolveSession(
  env: PostgresEnv,
  request: Request,
): Promise<AuthenticatedSession | null> {
  const rawToken = readCookie(request, cookieName(request));
  if (!rawToken) return null;

  const rows = await withDatabase(env, (sql) =>
    sql<{ session_id: string; user_id: string }[]>`select session_id, user_id
      from app.resolve_auth_session(${rawToken})`,
  );

  const session = rows[0];
  return session
    ? { sessionId: session.session_id, userId: session.user_id }
    : null;
}

/** Revoke the current opaque session and return a clearing Set-Cookie value. */
export async function revokeSession(env: PostgresEnv, request: Request): Promise<string> {
  const rawToken = readCookie(request, cookieName(request));
  if (rawToken) {
    await withDatabase(env, (sql) =>
      sql`select app.revoke_auth_session(${rawToken})`,
    );
  }
  return serializeCookie(request, "", 0);
}
