import { withDatabase, type PostgresEnv } from "../db";

const TRANSACTION_TTL_SECONDS = 10 * 60;
const SECURE_COOKIE_NAME = "__Host-heyboss_oauth_tx";
const LOCAL_COOKIE_NAME = "heyboss_oauth_tx";

export type GoogleOAuthEnv = PostgresEnv & {
  GOOGLE_OAUTH_TRANSACTION_ENCRYPTION_KEY?: string;
};

export type GoogleOAuthTransactionStart = {
  state: string;
  nonce: string;
  codeChallenge: string;
  setCookie: string;
  expiresAt: string;
};

export type ConsumedGoogleOAuthTransaction = {
  nonceHash: string;
  codeVerifier: string;
  returnTo: string;
  clearCookie: string;
};

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return hex(new Uint8Array(digest));
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  const binary = Array.from(digest, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replace(/=/g, "").replaceAll("+", "-").replaceAll("/", "_");
}

function encryptionKey(env: GoogleOAuthEnv): Uint8Array {
  const value = env.GOOGLE_OAUTH_TRANSACTION_ENCRYPTION_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(value)) {
    throw new Error("GOOGLE_OAUTH_TRANSACTION_ENCRYPTION_KEY must be a 32-byte hexadecimal secret.");
  }
  return new Uint8Array(value.match(/.{2}/g)!.map((part) => parseInt(part, 16)));
}

async function aesKey(env: GoogleOAuthEnv): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encryptionKey(env),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

async function encryptVerifier(env: GoogleOAuthEnv, verifier: string): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await aesKey(env),
    new TextEncoder().encode(verifier),
  ));
  const combined = new Uint8Array(iv.length + encrypted.length);
  combined.set(iv, 0);
  combined.set(encrypted, iv.length);
  return combined;
}

async function decryptVerifier(env: GoogleOAuthEnv, combined: Uint8Array): Promise<string> {
  if (combined.length < 29) throw new Error("Stored PKCE verifier ciphertext is invalid.");
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    await aesKey(env),
    ciphertext,
  );
  return new TextDecoder().decode(plaintext);
}

function cookieName(request: Request): string {
  return new URL(request.url).protocol === "https:"
    ? SECURE_COOKIE_NAME
    : LOCAL_COOKIE_NAME;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index >= 0 && part.slice(0, index).trim() === name) {
      return part.slice(index + 1).trim() || null;
    }
  }
  return null;
}

function serializeBindingCookie(request: Request, binding: string | null): string {
  const secure = new URL(request.url).protocol === "https:";
  const name = secure ? SECURE_COOKIE_NAME : LOCAL_COOKIE_NAME;
  return [
    name + "=" + (binding ?? ""),
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=" + (binding ? TRANSACTION_TTL_SECONDS : 0),
    secure ? "Secure" : "",
  ].filter(Boolean).join("; ");
}

function validateReturnTo(request: Request, returnTo: string): string {
  if (
    !returnTo.startsWith("/") ||
    returnTo.startsWith("//") ||
    returnTo.includes("\\") ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(returnTo)
  ) {
    throw new Error("Google OAuth return path must be a local relative path.");
  }
  const resolved = new URL(returnTo, request.url);
  if (resolved.origin !== new URL(request.url).origin) {
    throw new Error("Google OAuth return path must remain on this origin.");
  }
  return resolved.pathname + resolved.search + resolved.hash;
}

/**
 * Create a short-lived, browser-bound OAuth transaction. The caller should
 * redirect to Google with the returned state, nonce and S256 code challenge.
 */
export async function createGoogleOAuthTransaction(
  env: GoogleOAuthEnv,
  request: Request,
  requestedReturnTo = "/app",
): Promise<GoogleOAuthTransactionStart> {
  const returnTo = validateReturnTo(request, requestedReturnTo);
  const state = randomToken();
  const nonce = randomToken();
  const browserBinding = randomToken();
  const verifier = randomToken();
  const codeChallenge = await sha256Base64Url(verifier);
  const [stateHash, nonceHash, bindingHash, verifierCiphertext] = await Promise.all([
    sha256(state),
    sha256(nonce),
    sha256(browserBinding),
    encryptVerifier(env, verifier),
  ]);
  const expiresAt = new Date(Date.now() + TRANSACTION_TTL_SECONDS * 1000).toISOString();

  await withDatabase(env, async (sql) => {
    await sql`select app.create_google_oauth_transaction(
      ${stateHash},
      ${nonceHash},
      ${bindingHash},
      ${verifierCiphertext},
      ${returnTo},
      ${expiresAt}::timestamptz
    )`;
  });

  return {
    state,
    nonce,
    codeChallenge,
    setCookie: serializeBindingCookie(request, browserBinding),
    expiresAt,
  };
}

/**
 * Atomically consume a state + browser-binding pair. Returns the PKCE verifier
 * only after AES-GCM authentication succeeds. The caller must still validate
 * the ID token signature, issuer, audience, timestamps and nonce.
 */
export async function consumeGoogleOAuthTransaction(
  env: GoogleOAuthEnv,
  request: Request,
  state: string,
): Promise<ConsumedGoogleOAuthTransaction | null> {
  const binding = readCookie(request, cookieName(request));
  if (!binding || !/^[A-Za-z0-9_-]{43}$/.test(state) || !/^[A-Za-z0-9_-]{43}$/.test(binding)) return null;

  const rows = await withDatabase(env, (sql) =>
    sql<{
      transaction_id: string;
      nonce_hash: string;
      pkce_verifier_ciphertext: Uint8Array;
      return_to: string;
    }[]>`select transaction_id, nonce_hash, pkce_verifier_ciphertext, return_to
      from app.consume_google_oauth_transaction(${state}, ${binding})`,
  );

  const row = rows[0];
  if (!row) return null;

  const codeVerifier = await decryptVerifier(
    env,
    new Uint8Array(row.pkce_verifier_ciphertext),
  );

  return {
    nonceHash: row.nonce_hash.trim(),
    codeVerifier,
    returnTo: row.return_to,
    clearCookie: serializeBindingCookie(request, null),
  };
}

export async function hashGoogleOidcNonce(nonce: string): Promise<string> {
  return sha256(nonce);
}
