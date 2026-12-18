# heyBoss.HERE — Technical architecture

## Current starting point
This branch is based on the account-owned `ai-brand-visibility-template-cloudflare` repository. The existing React Router 7 + Hono + Cloudflare Workers shell and AI visibility workflow are a starting point only. Existing AI-monitoring screens and APIs must be refactored into heyBoss.HERE modules before production. Hosting remains undecided.

## Target stack
- Web app: React 19, React Router 7, TypeScript, Tailwind CSS.
- API: Hono routes running on Cloudflare Workers (portable service boundaries to allow a later VPS/Hostinger deployment).
- Primary data: PostgreSQL with tenant-scoped schema and migrations. Prefer managed Postgres initially; Cloudflare D1 is not the primary choice for relational billing/tenant workflows.
- Async work: Cloudflare Queues for Google sync, scheduled posts and report generation; provider adapters keep queue implementation replaceable.
- File storage: S3-compatible object storage.
- Auth: secure server-side sessions, email verification, password reset, MFA-ready architecture.
- Billing: Stripe Checkout + Billing Portal + signed webhooks.
- Observability: structured logs, correlation IDs, audit events, error monitoring.

## Database migration status
- `db/migrations/0001_core.sql` defines the initial organization, membership, location, Google connection, reputation, AI visibility, subscription and audit tables with PostgreSQL row-level security policies.
- `db/migrations/0002_auth_sessions_and_invitations.sql` adds hashed session-token storage, one-time email token storage and organization invitations.
- These migrations are schema foundations only. The Worker does not yet connect to PostgreSQL, issue or validate sessions, send email, or enforce organization membership at runtime. Do not treat the presence of these tables as active authentication.

## Service boundaries
- auth-service: identity, sessions, invitations and memberships.
- tenant-service: organizations, clients, roles and entitlements.
- location-service: business locations and profile content.
- google-business adapter: OAuth, account/location discovery, supported GBP APIs and sync reconciliation.
- reputation-service: reviews, drafts, approval and reply history.
- ai-presence-service: knowledge profile, website checks, schema generation and prompt observation records.
- billing-service: Stripe customers, checkout, portal, webhook processing and entitlement checks.
- admin-service: platform operations with separately provisioned super-admin access.

## Environment variables (names only; values supplied by the operator)
DATABASE_URL
SESSION_SECRET
APP_BASE_URL
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
GOOGLE_REDIRECT_URI
GOOGLE_TOKEN_ENCRYPTION_KEY
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
STRIPE_PRICE_STARTER_MONTHLY
STRIPE_PRICE_PRO_MONTHLY
STRIPE_PRICE_AGENCY_MONTHLY
S3_ENDPOINT
S3_BUCKET
S3_ACCESS_KEY_ID
S3_SECRET_ACCESS_KEY
AI_GATEWAY_ACCOUNT_ID
AI_GATEWAY_TOKEN

## Security and operations
- Never commit .env files, credentials, OAuth tokens, private keys or customer data.
- Keep local secrets in ignored .dev.vars or secret manager.
- Validate all inputs with schemas and authorize every resource access against organization membership.
- Use webhook idempotency keys and transactional subscription updates.
- Encrypt Google refresh tokens at rest and rotate encryption keys with versioned key IDs.
- Include rate limiting, CSRF protection for cookie-authenticated mutations, secure cookies, CSP and audit logging.
- Provide sandbox/demo mode only when clearly labelled; do not silently substitute mock data in live mode.

## Deployment
Hosting provider intentionally undecided. Keep runtime adapters and environment configuration portable. Do not bind the product to Cloudflare-only storage or queue APIs without an abstraction layer. Add deployment guides once the hosting target is selected.
