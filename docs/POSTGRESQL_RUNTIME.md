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
   Repeat for `0002_auth_sessions_and_invitations.sql` and `0003_google_auth_identity.sql`.
6. Verify migration status and RLS policies before connecting real customer data.

## Runtime helper

`workers/db.ts` exports:

- `createDatabaseClient(env)`: creates a request-scoped Postgres.js client.
- `withDatabase(env, work)`: guarantees local client cleanup.
- `withUserTransaction(env, userId, work)`: sets `app.user_id` transaction-locally before invoking work.

The `userId` parameter must only come from a validated server-side session. Never pass a browser-supplied user ID. The transaction helper does not itself authenticate a user or authorize organization membership; RLS policies and explicit application-level role checks remain required.

## Current implementation boundary

This commit adds the driver, Worker compatibility setting, and reusable database runtime. It does **not** provision a database or Hyperdrive resource, run migrations, migrate legacy KV records, add login/session routes, or make the dashboard multi-tenant. The legacy shared KV API is still a production blocker. Do not deploy for customer data until all routes, queue consumers, loaders, and actions enforce a validated session and tenant boundary.
