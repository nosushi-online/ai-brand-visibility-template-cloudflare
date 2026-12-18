import { hashGoogleOidcNonce } from "./google-transaction";

const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const CLOCK_SKEW_SECONDS = 60;

type GoogleJwk = JsonWebKey & {
  kid?: string;
  alg?: string;
  use?: string;
};

type GoogleJwksResponse = {
  keys?: GoogleJwk[];
};

export type VerifiedGoogleIdentity = {
  subject: string;
  email: string;
  emailVerified: true;
  displayName: string | null;
  avatarUrl: string | null;
};

function decodeBase64Url(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Malformed base64url value in Google ID token.");
  }
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonPart<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))) as T;
}

function safeGoogleAvatar(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !(url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com"))) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function safeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/**
 * Verify Google's RS256-signed OIDC ID token using Google's published JWKS.
 * Never use decoded claims until this function has completed successfully.
 */
export async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string,
  expectedNonceHash: string,
): Promise<VerifiedGoogleIdentity> {
  if (!expectedClientId || !expectedNonceHash) {
    throw new Error("Google OIDC client ID and expected nonce are required.");
  }

  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Malformed Google ID token.");

  const header = decodeJsonPart<{ alg?: string; kid?: string; typ?: string }>(parts[0]);
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Google ID token signing algorithm.");
  }

  const response = await fetch(GOOGLE_JWKS_URL, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Unable to retrieve Google's signing keys.");

  const jwks = await response.json() as GoogleJwksResponse;
  const jwk = jwks.keys?.find((key) =>
    key.kid === header.kid && key.kty === "RSA" && (!key.use || key.use === "sig") &&
    (!key.alg || key.alg === "RS256")
  );
  if (!jwk) throw new Error("Google ID token signing key was not found.");

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signedContent = new TextEncoder().encode(parts[0] + "." + parts[1]);
  const signature = decodeBase64Url(parts[2]);
  const signatureValid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    signature,
    signedContent,
  );
  if (!signatureValid) throw new Error("Google ID token signature is invalid.");

  const claims = decodeJsonPart<{
    iss?: string;
    aud?: string | string[];
    azp?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    nbf?: number;
    nonce?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  }>(parts[1]);

  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") {
    throw new Error("Unexpected Google ID token issuer.");
  }
  if (!audiences.includes(expectedClientId)) {
    throw new Error("Google ID token audience does not match this application.");
  }
  if (audiences.length > 1 && claims.azp !== expectedClientId) {
    throw new Error("Google ID token authorized party does not match this application.");
  }
  if (claims.azp && claims.azp !== expectedClientId) {
    throw new Error("Google ID token authorized party does not match this application.");
  }
  if (!claims.sub || typeof claims.sub !== "string") {
    throw new Error("Google ID token has no stable subject.");
  }
  if (!claims.exp || claims.exp <= now - CLOCK_SKEW_SECONDS) {
    throw new Error("Google ID token has expired.");
  }
  if (!claims.iat || claims.iat > now + CLOCK_SKEW_SECONDS || claims.iat < now - 3600) {
    throw new Error("Google ID token issued-at time is invalid.");
  }
  if (claims.nbf && claims.nbf > now + CLOCK_SKEW_SECONDS) {
    throw new Error("Google ID token is not yet valid.");
  }
  if (!claims.nonce || !safeEqual(await hashGoogleOidcNonce(claims.nonce), expectedNonceHash)) {
    throw new Error("Google ID token nonce does not match the authorization transaction.");
  }
  if (claims.email_verified !== true || !claims.email || !claims.email.includes("@")) {
    throw new Error("A verified Google email address is required.");
  }

  return {
    subject: claims.sub,
    email: claims.email.trim().toLowerCase(),
    emailVerified: true,
    displayName: typeof claims.name === "string" ? claims.name.slice(0, 200) : null,
    avatarUrl: safeGoogleAvatar(claims.picture),
  };
}
