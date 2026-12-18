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
2. Resolve the organization from the validated session on every request; never trust a client-supplied organization or domain as authorization.
3. Enforce membership and role checks in every loader, action, and API handler.
4. Replace global KV records with tenant-scoped persistence. Keep secrets and Google refresh tokens encrypted at rest.
5. Add CSRF protection for cookie-authenticated mutations, rate limits, audit events, and safe error handling.
6. Add automated tests proving cross-tenant reads and writes are rejected.
7. Run dependency audit, typecheck, build, and security tests in CI before deployment.

## Google and AI integration boundaries

- Google Business Profile access must use Google's OAuth consent and the official APIs/scopes approved for the application. No connection is active merely because environment variable names exist.
- There is no assumed public ChatGPT Business Hub management API. AI visibility checks are observations of responses, not an official ranking signal or guaranteed placement.

## Operational rule

Do not deploy this branch for public customer use, connect production Google accounts, or store personal/customer data until all release blockers above are closed and independently tested.
