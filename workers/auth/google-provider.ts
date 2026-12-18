import type { GoogleOAuthTransactionStart } from "./google-transaction";

export type GoogleProviderEnv = {
  GOOGLE_OAUTH_CLIENT_ID?: string;
  GOOGLE_OAUTH_CLIENT_SECRET?: string;
  GOOGLE_OAUTH_REDIRECT_URI?: string;
};

const GOOGLE_AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

function required(value: string | undefined, name: string): string {
  if (!value?.trim()) throw new Error(`${name} is not configured.`);
  return value.trim();
}

/** Build the Google OIDC authorization URL from a persisted server transaction. */
export function buildGoogleAuthorizationUrl(
  env: GoogleProviderEnv,
  transaction: GoogleOAuthTransactionStart,
): string {
  const params = new URLSearchParams({
    client_id: required(env.GOOGLE_OAUTH_CLIENT_ID, "GOOGLE_OAUTH_CLIENT_ID"),
    redirect_uri: required(env.GOOGLE_OAUTH_REDIRECT_URI, "GOOGLE_OAUTH_REDIRECT_URI"),
    response_type: "code",
    scope: "openid email profile",
    state: transaction.state,
    nonce: transaction.nonce,
    code_challenge: transaction.codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return GOOGLE_AUTHORIZATION_ENDPOINT + "?" + params.toString();
}

/**
 * Exchange an authorization code server-to-server. The caller must consume
 * the state-bound transaction first and pass its decrypted PKCE verifier.
 */
export async function exchangeGoogleAuthorizationCode(
  env: GoogleProviderEnv,
  code: string,
  codeVerifier: string,
): Promise<{ idToken: string }> {
  if (!code || code.length > 4096 || Array.from(code).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
    throw new Error("Google authorization code is missing or malformed.");
  }
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(codeVerifier)) {
    throw new Error("Google PKCE verifier is malformed.");
  }

  const body = new URLSearchParams({
    code,
    client_id: required(env.GOOGLE_OAUTH_CLIENT_ID, "GOOGLE_OAUTH_CLIENT_ID"),
    client_secret: required(env.GOOGLE_OAUTH_CLIENT_SECRET, "GOOGLE_OAUTH_CLIENT_SECRET"),
    redirect_uri: required(env.GOOGLE_OAUTH_REDIRECT_URI, "GOOGLE_OAUTH_REDIRECT_URI"),
    grant_type: "authorization_code",
    code_verifier: codeVerifier,
  });

  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    // Do not surface Google's raw response; it can contain sensitive diagnostics.
    throw new Error("Google authorization code exchange failed.");
  }

  const payload = await response.json() as { id_token?: unknown };
  if (typeof payload.id_token !== "string" || payload.id_token.length > 16_384) {
    throw new Error("Google token response did not contain a valid ID token.");
  }
  return { idToken: payload.id_token };
}
