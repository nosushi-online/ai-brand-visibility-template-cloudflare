# Security review — heyBoss.HERE

## Current release status: NOT SAFE FOR PRODUCTION

This branch is a product-development baseline, not a production-ready multi-tenant SaaS. The inherited AI visibility template currently stores site and analysis data in a shared Cloudflare KV namespace and exposes its API routes without an authenticated tenant/session boundary.

## Confirmed release blockers

- The Hono API mounted at `/api` currently has no authentication middleware.
- Site CRUD endpoints can read, create, and delete entries in the shared `sites` KV key.
- Site-scoped prompts, model settings, test execution, and result endpoints do not verify organization membership or resource ownership.
- The React Router dashboard loaders read the same shared KV data without a tenant identity.
- PostgreSQL now contains schema primitives for sessions, email tokens and organization invitations (`0002_auth_sessions_and_invitations.sql`), but no verified session issuance, token validation/consumption, email delivery, password reset, invitation acceptance, or runtime role enforcement flow has been implemented.
- The PostgreSQL migrations are not yet connected to the running application; the new auth tables are storage definitions only.

## Required before any customer or real-business data is added

1. Implement authentication with secure, HttpOnly, SameSite cookies and server-side session validation.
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
- The package manifest has no PostgreSQL client dependency and the Worker has no verified runtime database binding; the SQL migrations are not executable by the application yet.

## Detailed implementation plan

See [TENANT_ISOLATION_PLAN.md](./TENANT_ISOLATION_PLAN.md) for the route inventory, target request lifecycle, phased implementation, and acceptance tests.

## Public website fetch hardening\n\n- The public setup analyzer no longer follows redirects automatically or reads an unbounded response. Every redirect is checked again, only HTTPS is allowed, and response size/time are bounded.\n- Residual risk: hostname validation alone cannot prove that DNS resolves to a public address. Use an outbound proxy or equivalent egress control that blocks private, loopback, link-local and reserved IP ranges before production.\n\n## Google sign-in and anti-bot controls

- Migration `0003_google_auth_identity.sql` adds a separate Google OIDC identity mapping; it is not the Google Business Profile connection table.
- `workers/security/turnstile.ts` contains a fail-closed Siteverify helper, but it is not yet called by any registration/login endpoint or UI form.
- Google OIDC credentials and Turnstile keys are represented in `.dev.vars.example`; no real secrets are committed.
- Google sign-in and Turnstile are not active until OAuth state/nonce/PKCE storage, ID-token verification, session issuance, forms, Siteverify calls and security tests are implemented.
- See `docs/GOOGLE_AUTH_AND_TURNSTILE.md` for the flow and acceptance tests.

## Google and AI integration boundaries

- Google Business Profile access must use Google's OAuth consent and the official APIs/scopes approved for the application. No connection is active merely because environment variable names exist.
- There is no assumed public ChatGPT Business Hub management API. AI visibility checks are observations of responses, not an official ranking signal or guaranteed placement.

## Operational rule

Do not deploy this branch for public customer use, connect production Google accounts, or store personal/customer data until all release blockers above are closed and independently tested.
