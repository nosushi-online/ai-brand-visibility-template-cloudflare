# Authentication and tenant-isolation implementation plan — heyBoss.HERE

## Decision

Do not bolt a login form onto the inherited KV application. The current application has no authenticated identity, and its shared KV keys cannot safely represent multiple customers. Authentication and data ownership must be introduced as one coordinated migration.

The PostgreSQL schema in `db/migrations/0001_core.sql` and `0002_auth_sessions_and_invitations.sql` is a starting point only. It is not connected to the Worker runtime.

## Current exposure inventory

| Surface | Current behavior | Required change |
| --- | --- | --- |
| `GET/POST/DELETE /api/sites` | Reads or writes the global `sites` KV key | Require session + organization membership; persist by tenant |
| `/api/sites/:domain/*` | Prompts, models and tests use domain-derived KV keys | Resolve an authorized location/site from the session tenant; never authorize by domain |
| `/api/tests/:id/status` | Reads a test by caller-supplied ID | Verify test ownership through tenant-scoped database lookup |
| `/api/results/:id*` | Reads results by caller-supplied ID | Verify tenant ownership before returning or exporting |
| `/api/setup` | Public AI-assisted setup endpoint accepts arbitrary domain | Authenticate, validate and rate-limit; protect outbound fetch against SSRF |
| Dashboard and results loaders | Read shared KV directly during SSR | Use the same server-side session and tenant repository as API routes |
| Queue consumer | Accepts jobs identified by test ID/domain only | Carry immutable tenant/site IDs and verify job ownership at enqueue/consume |
| `/api/models` | Returns public model inventory | May remain public; it contains no customer data |

## Target request lifecycle

1. Validate a random opaque session token from a Secure, HttpOnly, SameSite cookie. Store only its SHA-256 hash in `app.auth_sessions`.
2. Reject expired, revoked or unknown sessions. Update last-seen timestamps with bounded frequency.
3. Resolve the user's active organization from server-side membership records. Never accept an organization ID, role, owner ID or tenant scope from request JSON as authority.
4. Load the requested site/location by both its ID and organization ID.
5. Apply role permissions on the server for every loader, action, API route, export and background job.
6. Set transaction-local PostgreSQL tenant context before querying tables protected by RLS. RLS is defense in depth, not a substitute for application authorization.
7. Return only the minimum fields required by the caller.

## Implementation phases

### Phase 1 — runtime and dependency decision
- Inspect the package manager and lockfile, Cloudflare compatibility, and available PostgreSQL connectivity options.
- Choose a Cloudflare-compatible PostgreSQL client/driver and document connection pooling constraints.
- Add typed runtime bindings for the database and secrets without committing credentials.
- Create a migration runner that is safe to execute once and records applied migration IDs.

### Phase 2 — identity and sessions
- Implement signup/sign-in, password hashing with a maintained password-hashing library, email verification, password reset and sign-out.
- Implement Google OpenID Connect sign-in with dedicated OAuth credentials, state, nonce, PKCE, verified ID-token signature/claims and explicit account linking. Keep it separate from Google Business Profile OAuth.
- Integrate Cloudflare Turnstile into abuse-sensitive forms and verify every token server-side with Siteverify; validate hostname/action and fail closed.
- Generate high-entropy opaque session tokens; store hashes only.
- Set cookies with `Secure`, `HttpOnly`, `SameSite=Lax`, a narrow path and an appropriate expiry.
- Add CSRF protection to cookie-authenticated mutations and rate limits to authentication endpoints.
- Implement invitation acceptance with hashed, expiring, single-use tokens.

### Phase 3 — tenant-aware persistence
- Introduce repository functions that require a validated tenant context.
- Migrate site, prompt, model, test, result and citation records from global KV keys into PostgreSQL tables with organization/site foreign keys.
- Include `organization_id` and `site_id` in queue messages; verify the referenced records before processing.
- Do not silently fall back to global KV if PostgreSQL is unavailable.
- Provide an explicit, reviewed migration/import path for any existing KV data; do not attach legacy records to an arbitrary customer.

### Phase 4 — authorization and UI
- Apply session and membership checks to every private React Router loader/action and every Hono endpoint.
- Add organization switching only after validating membership in the selected organization.
- Enforce role permissions for owner, admin, member and agency workflows.
- Add user-facing authentication, onboarding, invitation and account recovery screens.

### Phase 5 — verification
- Unit-test token expiry, revocation, password reset and invitation single-use behavior.
- Integration-test every route with unauthenticated, same-tenant and cross-tenant identities.
- Prove that changing a domain, site ID, test ID or result ID cannot access another tenant's data.
- Test RLS with the same database role used by the Worker.
- Run typecheck, production build, dependency audit and security tests in CI.

## Acceptance criteria

- No private API, loader, export or mutation works without a valid session.
- A member cannot read or modify another organization's site, prompts, models, tests, results or billing state, even with guessed IDs.
- Every persisted customer record has an organization ownership path enforced by foreign keys and authorization checks.
- Background jobs cannot be forged to read or write another tenant's data.
- No secrets are committed; session tokens, Google refresh tokens and payment secrets are never exposed to the browser.
- Tests demonstrate the negative cases, not only successful login and CRUD flows.

## Explicit non-goals for this phase

- No production Google Business Profile OAuth or synchronization.
- Google OIDC and Turnstile are not active until their runtime endpoints, forms, secrets and tests are wired.
- No Stripe checkout or subscription enforcement.
- No promise of visibility/ranking in AI assistants.
- No production deployment or real customer data until the acceptance criteria pass.

## Current technical findings

- `package.json` currently has no PostgreSQL client dependency.
- `workers/app.ts` mounts the API without authentication middleware.
- `workers/api.ts` uses global/shared KV keys for customer-managed data.
- `app/routes/dashboard.tsx`, `results.tsx`, `prompts.tsx` and `models.tsx` read KV directly in server loaders.
- `workers/queue.ts` writes citations using test-ID-only keys.
- Cloudflare KV is configured in `wrangler.jsonc`; the application has no verified runtime PostgreSQL binding yet.
