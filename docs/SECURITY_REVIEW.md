# Security review — heyBoss.HERE

## Current release status: NOT SAFE FOR PRODUCTION

This branch is a product-development baseline, not a production-ready multi-tenant SaaS. The inherited AI visibility template currently stores site and analysis data in a shared Cloudflare KV namespace and exposes its API routes without an authenticated tenant/session boundary.

## Confirmed release blockers

- The Hono API mounted at `/api` currently has no authentication middleware.
- Site CRUD endpoints can read, create, and delete entries in the shared `sites` KV key.
- Site-scoped prompts, model settings, test execution, and result endpoints do not verify organization membership or resource ownership.
- The React Router dashboard loaders read the same shared KV data without a tenant identity.
- PostgreSQL contains session, email-token and invitation tables (`0002_auth_sessions_and_invitations.sql`), plus restricted session issue/resolve/revoke functions (`0004_secure_auth_session_functions.sql`). The Worker helper at `workers/auth/session.ts` creates opaque tokens, stores only token digests and resolves/revokes sessions. Migration `0005_google_oauth_transactions.sql` and `workers/auth/google-transaction.ts` add short-lived browser-bound OIDC transactions, one-time consumption, SHA-256 state/nonce/binding digests and AES-GCM encryption of the PKCE verifier. `workers/auth/google-provider.ts` builds the authorization URL and exchanges codes; `workers/auth/google-id-token.ts` verifies RS256 signatures and OIDC claims. Migration `0006_google_account_provisioning.sql` and `workers/auth/google-account.ts` safely create the first user and owner organization, refusing email-only account linking. These primitives are not yet wired to authentication endpoints or route middleware; migrations must be applied and EXECUTE grants given to a dedicated least-privilege DB role.
- A request-scoped PostgreSQL runtime now exists in `workers/db.ts`, using Postgres.js and an optional Hyperdrive binding (or local-only `DATABASE_URL`). The real Hyperdrive resource is not provisioned or bound, and migrations have not been executed. The runtime helper is not yet used by the legacy API, dashboard loaders, or queue consumer; the session and Google OIDC helpers remain unwired to HTTP endpoints and route guards.

## Required before any customer or real-business data is added

1. Wire the opaque session primitives to a complete authentication flow, with secure HttpOnly SameSite cookies and server-side session validation. Add CSRF protection and session rotation/revocation tests.
2. Implement Google OpenID Connect with state, nonce, PKCE, verified ID tokens and explicit account linking; keep identity sign-in separate from Google Business Profile OAuth.
3. Wire Cloudflare Turnstile into signup and abuse-sensitive forms, verifying tokens server-side with Siteverify and fail-closed behavior.
4. Resolve the organization from the validated session on every request; never trust a client-supplied organization or domain as authorization.
5. Enforce membership and role checks in every loader, action, and API handler.
6. Replace global KV records with tenant-scoped persistence. Keep secrets and Google refresh tokens encrypted at rest.
7. Add CSRF protection for cookie-authenticated mutations, rate limits, audit events, and safe error handling.
8. Add automated tests proving cross-tenant reads and writes are rejected, Google OIDC claims cannot be forged/replayed, and Turnstile failures are rejected.
9. Run dependency audit, typecheck, build, and security tests in CI before deployment.

- The setup endpoint now uses `workers/security/public-website-fetch.ts`: HTTPS-only host validation, rejection of IP literals and local-looking names, redirect revalidation (maximum three), five-second timeout and a 1 MB response cap. This reduces SSRF exposure, but Cloudflare Workers do not provide a portable DNS-resolution check here; a controlled outbound proxy with resolved-public-IP enforcement and automated adversarial tests are still required before treating SSRF protection as complete.
- Queue jobs and citation keys currently identify work by test ID/domain without an immutable tenant ownership check.
- The PostgreSQL driver dependency and Workers Node.js compatibility setting are present. A real Hyperdrive binding ID and database provisioning are still required; migrations currently need to be applied by a trusted external PostgreSQL migration client.

## Detailed implementation plan

See [TENANT_ISOLATION_PLAN.md](./TENANT_ISOLATION_PLAN.md) for the route inventory, target request lifecycle, phased implementation, and acceptance tests.

## PostgreSQL runtime foundation

- Added Postgres.js and a request-scoped helper using Cloudflare Hyperdrive in deployed Workers, with a local-only `DATABASE_URL` fallback.
- The helper keeps prepared statements enabled, limits local client connections, and exposes a transaction-local RLS identity setter. That setter accepts only a UUID-shaped value; the caller must still source it from a validated session.
- No database or Hyperdrive resource has been provisioned, no migrations have been applied, and no existing route has been migrated. This is runtime scaffolding, not active authentication or tenant isolation.
- See [POSTGRESQL_RUNTIME.md](./POSTGRESQL_RUNTIME.md) for provisioning and migration steps.

## Public website fetch hardening

- The public setup analyzer no longer follows redirects automatically or reads an unbounded response. Every redirect is checked again, only HTTPS is allowed, and response size/time are bounded.
- Residual risk: hostname validation alone cannot prove that DNS resolves to a public address. Use an outbound proxy or equivalent egress control that blocks private, loopback, link-local and reserved IP ranges before production.

## Google sign-in and anti-bot controls

- Migration `0003_google_auth_identity.sql` adds a separate Google OIDC identity mapping; it is not the Google Business Profile connection table.
- `workers/security/turnstile.ts` contains a fail-closed Siteverify helper, but it is not yet called by any registration/login endpoint or UI form.
- Google OIDC credentials and Turnstile keys are represented in `.dev.vars.example`; the dedicated `GOOGLE_OAUTH_TRANSACTION_ENCRYPTION_KEY` placeholder was added for AES-GCM PKCE verifier protection. No real secrets are committed.
- `workers/auth/google-provider.ts` builds the Google authorization URL and exchanges codes with PKCE; `workers/auth/google-id-token.ts` verifies RS256 signatures and required OIDC claims. These helpers are not wired to start/callback routes, account provisioning/linking or session issuance.
- Google sign-in and Turnstile are not active until endpoints, forms, Siteverify calls, route protection, CSRF/rate limits and automated security tests are implemented.
- See `docs/GOOGLE_AUTH_AND_TURNSTILE.md` for the flow and acceptance tests.

## Google and AI integration boundaries

- Google Business Profile access must use Google's OAuth consent and the official APIs/scopes approved for the application. No connection is active merely because environment variable names exist.
- There is no assumed public ChatGPT Business Hub management API. AI visibility checks are observations of responses, not an official ranking signal or guaranteed placement.

## Operational rule

Do not deploy this branch for public customer use, connect production Google accounts, or store personal/customer data until all release blockers above are closed and independently tested.
