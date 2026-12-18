# Google sign-in and Cloudflare Turnstile — heyBoss.HERE

## Scope and separation

heyBoss.HERE will support Google OpenID Connect as an authentication method. This is separate from the Google Business Profile integration:
- Google sign-in identifies a human user with the OpenID Connect scopes `openid email profile`.
- Google Business Profile OAuth grants access to business locations and management APIs. It requires its own consent flow, approved scopes and token storage.
- Never reuse the GBP refresh token or OAuth client as the identity-provider session.

## Google OpenID Connect flow

1. The browser requests the server endpoint `GET /api/auth/google/start`.
2. The server generates cryptographically random `state`, `nonce` and PKCE verifier/challenge (S256). Store state, nonce and verifier server-side with a short expiry and bind the transaction to a secure, HttpOnly, SameSite=Lax cookie.
3. Redirect to Google's authorization endpoint with the dedicated `GOOGLE_OAUTH_CLIENT_ID`, exact registered redirect URI, scopes `openid email profile`, response type `code`, state, nonce, and PKCE challenge.
4. Callback rejects missing, expired, replayed or mismatched state before exchanging the authorization code server-to-server with the PKCE verifier.
5. Validate the returned ID token cryptographically against Google's published signing keys; validate issuer, audience, expiry, issued-at and nonce. Do not treat a decoded JWT as verified.
6. Require `email_verified=true`. Use the immutable OIDC `sub` as the provider identity key; email is a mutable attribute, not the identity key.
7. Create or retrieve the user and identity mapping in a single database transaction. Do not silently link a Google identity to an existing password account by matching email alone; require an authenticated account-linking flow or a separately verified recovery process.
8. Issue a new opaque application session, store only its hash in `app.auth_sessions`, rotate/clear the OAuth transaction cookie, and set a Secure, HttpOnly, SameSite cookie.
9. Redirect only to a validated local relative return path. Never accept arbitrary callback/redirect URLs.

Use a separate OAuth client ID and secret for sign-in:
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URI`

The existing `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI` remain reserved for the Google Business Profile integration.

## Cloudflare Turnstile

- Render the Turnstile widget on registration and other abuse-sensitive public authentication forms. Use the public `TURNSTILE_SITE_KEY` in the browser.
- Submit the widget response token to the server with the form. Never treat a successful client-side widget callback as proof.
- Call Cloudflare Siteverify from the Worker with the secret `TURNSTILE_SECRET_KEY`; the secret must never reach browser code.
- The server helper at `workers/security/turnstile.ts` fails closed when the secret/token is absent, Siteverify errors, or verification fails. It can also validate expected hostname and action.
- Set `TURNSTILE_EXPECTED_HOSTNAME` to the exact production hostname. Use the appropriate hostname for local development.
- Use distinct action labels (for example `signup`, `login`, `password_reset`) and verify the expected action server-side.
- Treat tokens as single-use and short-lived. Do not cache a successful token or allow a token to be replayed for another action.
- Add server-side rate limiting by IP and account identifier as a separate control; Turnstile is not a replacement for rate limits, CSRF protection or authentication.
- Do not log raw tokens, secrets, authorization codes, session cookies or full identity tokens.

## Environment variables

See `.dev.vars.example`. Configure production secrets through Cloudflare secret management, not Wrangler plaintext vars or Git. Register the exact Google redirect URI in Google Cloud Console and the correct site hostname in Cloudflare Turnstile.

## Current implementation status

- Added `app.google_auth_identities` schema in migration `0003_google_auth_identity.sql`.
- Added a reusable server-side Siteverify helper in `workers/security/turnstile.ts`.
- Added separate Google sign-in and Turnstile environment variable placeholders.
- Added a PostgreSQL session function migration (`0004_secure_auth_session_functions.sql`) and server-side opaque-session helpers (`workers/auth/session.ts`). These helpers store only SHA-256 token digests and use HttpOnly/SameSite cookies; production uses a `__Host-` Secure cookie.
- Session functions are not usable until migration `0004` is applied and EXECUTE is granted to a dedicated least-privilege application DB role.
- Added migration `0005_google_oauth_transactions.sql` and `workers/auth/google-transaction.ts`: state, nonce and browser binding are stored as SHA-256 digests; the PKCE verifier is encrypted with AES-256-GCM and the transaction is browser-bound, expires after ten minutes, and can be consumed only once.
- Added `workers/auth/google-provider.ts` to build the Google authorization URL and exchange authorization codes server-to-server with the PKCE verifier.
- Added `workers/auth/google-id-token.ts` to verify Google RS256 signatures against the published JWKS and validate issuer, audience, authorized party, timestamps, nonce and verified email.
- Added migration `0006_google_account_provisioning.sql` and `workers/auth/google-account.ts` to bootstrap a user, owner organization and incomplete Starter subscription only after successful token verification. An existing account with the same email is never silently linked; the function requires a separate account-linking flow.
- Configure `GOOGLE_OAUTH_TRANSACTION_ENCRYPTION_KEY` as a dedicated 32-byte hexadecimal secret (64 hex characters); do not reuse the GBP token encryption key.
- This is still not an active login flow: Google start/callback endpoints, explicit account linking, login UI, Turnstile widget wiring, route protection and CSRF/rate-limit controls remain unimplemented. No automated auth tests or build/typecheck have been run. No automated auth tests or build/typecheck have been run. Do not advertise Google sign-in or bot protection as active.

## Required tests before activation

- Google callback rejects state/nonce mismatch, expired state, replayed code, invalid signature, wrong issuer/audience, expired token and unverified email.
- Google identity linking cannot take over an existing account by matching email.
- Redirect validation blocks external URLs and protocol-relative paths.
- Turnstile rejects missing/invalid/expired/replayed tokens, wrong hostname and wrong action; Siteverify network failures fail closed.
- Signup/login/password-reset endpoints are rate-limited and protected against CSRF where cookie-authenticated.
- No Google tokens, Turnstile secrets or application sessions are exposed to client bundles or logs.
