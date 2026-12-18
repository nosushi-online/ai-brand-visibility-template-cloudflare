/**
 * Server-side Cloudflare Turnstile verification.
 * Fail-closed helper: call from the server handler before account creation
 * or another sensitive flow. Never trust a client widget response alone.
 */
export type TurnstileEnv = {
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_EXPECTED_HOSTNAME?: string;
};

type SiteverifyResponse = {
  success: boolean;
  hostname?: string;
  action?: string;
  cdata?: string;
  challenge_ts?: string;
  "error-codes"?: string[];
};

export type TurnstileResult =
  | { ok: true; hostname: string; action?: string }
  | { ok: false; reason: "missing-secret" | "missing-token" | "verification-failed" | "hostname-mismatch" | "action-mismatch"; errorCodes?: string[] };

/** Verify a Turnstile token with Cloudflare Siteverify. */
export async function verifyTurnstile(
  env: TurnstileEnv,
  token: string | null | undefined,
  options: { remoteIp?: string; expectedAction?: string } = {},
): Promise<TurnstileResult> {
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) return { ok: false, reason: "missing-secret" };
  if (!token || token.length > 2048) return { ok: false, reason: "missing-token" };

  const body = new URLSearchParams({ secret, response: token });
  if (options.remoteIp) body.set("remoteip", options.remoteIp);

  let result: SiteverifyResponse;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { ok: false, reason: "verification-failed" };
    result = (await response.json()) as SiteverifyResponse;
  } catch {
    return { ok: false, reason: "verification-failed" };
  }

  if (!result.success) {
    return { ok: false, reason: "verification-failed", errorCodes: result["error-codes"] ?? [] };
  }

  const expectedHostname = env.TURNSTILE_EXPECTED_HOSTNAME?.toLowerCase();
  if (expectedHostname && result.hostname?.toLowerCase() !== expectedHostname) {
    return { ok: false, reason: "hostname-mismatch" };
  }
  if (options.expectedAction && result.action !== options.expectedAction) {
    return { ok: false, reason: "action-mismatch" };
  }

  return { ok: true, hostname: result.hostname ?? "", action: result.action };
}
