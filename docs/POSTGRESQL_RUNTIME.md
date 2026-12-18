# PostgreSQL runtime — heyBoss.HERE

## Architecture choice

The application uses PostgreSQL as its portable system of record and Cloudflare Hyperdrive as the deployed Workers connection layer. Hyperdrive can connect to PostgreSQL-compatible providers; the database vendor remains deliberately undecided.

- Worker binding: `HYPERDRIVE`
- Local development fallback: `DATABASE_URL` in an untracked `.dev.vars`
- Driver: Postgres.js `3.4.8`
- Driver settings: maximum five local connections, no type-fetch round trip, prepared statements left enabled.
- Do not commit connection strings, credentials, Hyperdrive IDs, or encryption keys.

Cloudflare requires Node.js compatibility for PostgreSQL drivers. This project opts in through `compatibility_flags: ["nodejs_compat"]`. Hyperdrive should be configured in Wrangler only after a real PostgreSQL database has been provisioned.

## Provisioning

1. Choose a PostgreSQL provider and create a database with TLS enabled.
2. Create a Cloudflare Hyperdrive configuration using its connection string:
   `npx wrangler hyperdrive create heyboss-here-db --connection-string="postgres://USER:PASSWORD@HOST:5432/DATABASE"`
3. Add the returned ID to `wrangler.jsonc`:

   ```jsonc
   "hyperdrive": [
     { "binding": "HYPERDRIVE", "id": "YOUR_REAL_HYPERDRIVE_ID" }
   ]
   ```

4. For local development, set `DATABASE_URL` in `.dev.vars`; never commit that file.
5. Apply migrations in order using a trusted PostgreSQL migration client:
   `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0001_core.sql`
   Repeat in order for `0002_auth_sessions_and_invitations.sql`, `0003_google_auth_identity.sql`, `0004_secure_auth_session_functions.sql`, `0005_google_oauth_transactions.sql`, and `0006_google_account_provisioning.sql`.
6. Verify migration status and RLS policies before connecting real customer data.

## Runtime helper

`workers/db.ts` exports:

- `createDatabaseClient(env)`: creates a request-scoped Postgres.js client.
- `withDatabase(env, work)`: guarantees local client cleanup.
- `withUserTransaction(env, userId, work)`: sets `app.user_id` transaction-locally before invoking work.

The `userId` parameter must only come from a validated server-side session. Never pass a browser-supplied user ID. The transaction helper does not itself authenticate a user or authorize organization membership; RLS policies and explicit application-level role checks remain required.

## Secure session primitives

Migration `0004_secure_auth_session_functions.sql` adds three narrowly scoped `SECURITY DEFINER` functions for session issue, resolve and revoke. Their execution is revoked from `PUBLIC`; they must be granted only to the dedicated application database role after it is created. For example, as the database administrator (replace the role name with the actual least-privilege runtime role):

```sql
GRANT EXECUTE ON FUNCTION app.issue_auth_session(uuid, text, timestamptz, text) TO heyboss_app;
GRANT EXECUTE ON FUNCTION app.resolve_auth_session(text) TO heyboss_app;
GRANT EXECUTE ON FUNCTION app.revoke_auth_session(text) TO heyboss_app;
```

The session functions must remain owned by a trusted migration/database owner with access to `app.auth_sessions`. The OAuth transaction functions in migration `0005_google_oauth_transactions.sql` also require explicit grants to the same dedicated runtime role:

```sql
GRANT EXECUTE ON FUNCTION app.create_google_oauth_transaction(text, text, text, bytea, text, timestamptz) TO heyboss_app;
GRANT EXECUTE ON FUNCTION app.consume_google_oauth_transaction(text, text) TO heyboss_app;
GRANT EXECUTE ON FUNCTION app.provision_google_user(text, text, boolean, text, text) TO heyboss_app;
```

The OAuth transaction table stores state, nonce and browser binding only as SHA-256 digests; the PKCE verifier is encrypted with a dedicated 32-byte AES-256-GCM key (`GOOGLE_OAUTH_TRANSACTION_ENCRYPTION_KEY`). Migration `0006_google_account_provisioning.sql` adds a trusted bootstrap function that creates a user, an owner organization and an incomplete Starter subscription only after a verified Google identity is supplied. If an email already belongs to an account without that Google subject, it refuses implicit linking and returns `GOOGLE_ACCOUNT_LINK_REQUIRED`. The Worker wrapper is `workers/auth/google-account.ts`. Do not grant the runtime role direct table access to `app.auth_sessions` or use a general `BYPASSRLS` role for ordinary tenant queries. The application helper in `workers/auth/session.ts` creates a 256-bit opaque token, stores only its SHA-256 digest, resolves it through the restricted function, and revokes it on logout. `workers/auth/google-transaction.ts` creates short-lived, browser-bound OAuth transactions and atomically consumes them once; it encrypts the PKCE verifier at rest. Production cookies use the `__Host-` prefix with `Secure`, `HttpOnly`, `Path=/` and `SameSite=Lax`; local HTTP development uses a separate non-prefixed cookie.

These are authentication primitives only. They do not authenticate a user by themselves, validate a Google ID token, protect API routes, implement CSRF defenses, or establish organization authorization. Do not expose a login flow until those layers are complete.

## Current implementation boundary

The branch includes the driver, Worker compatibility setting, database runtime, session SQL functions and server-side session helpers. It does **not** provision a database or Hyperdrive resource, run migrations, migrate legacy KV records, add login/session routes, or make the dashboard multi-tenant. The legacy shared KV API is still a production blocker. Do not deploy for customer data until all routes, queue consumers, loaders, and actions enforce a validated session and tenant boundary.
