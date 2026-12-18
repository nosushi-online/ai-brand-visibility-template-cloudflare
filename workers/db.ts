import postgres from "postgres";

export type PostgresEnv = {
  /** Cloudflare Hyperdrive binding. Recommended for deployed Workers. */
  HYPERDRIVE?: { connectionString: string };
  /** Direct connection string for local development only. */
  DATABASE_URL?: string;
};

export type DatabaseClient = ReturnType<typeof postgres>;

/**
 * Create a request-scoped PostgreSQL client.
 *
 * Hyperdrive owns the upstream connection pool; creating a lightweight client
 * per request follows Cloudflare's recommended usage. Keep prepared statements
 * enabled (the Postgres.js default) for Hyperdrive transaction pooling.
 */
export function createDatabaseClient(env: PostgresEnv): DatabaseClient {
  const connectionString = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("PostgreSQL is not configured. Bind HYPERDRIVE or set DATABASE_URL for local development.");
  }

  return postgres(connectionString, {
    max: 5,
    fetch_types: false,
    connect_timeout: 5,
    idle_timeout: 5,
    connection: {
      application_name: "heyBoss.HERE",
    },
    // Do not set prepare:false: Hyperdrive transaction pooling requires
    // prepared statements to remain enabled for Postgres.js.
  });
}

/** Run work with a request-scoped client and always release its local resources. */
export async function withDatabase<T>(
  env: PostgresEnv,
  work: (sql: DatabaseClient) => Promise<T>,
): Promise<T> {
  const sql = createDatabaseClient(env);
  try {
    return await work(sql);
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/**
 * Execute user-scoped work inside a transaction with the RLS identity set
 * transaction-locally. userId must come from a validated server-side session,
 * never from request JSON, query parameters, or an untrusted header.
 */
export async function withUserTransaction<T>(
  env: PostgresEnv,
  userId: string,
  work: (tx: any) => Promise<T>,
): Promise<T> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error("A valid authenticated user ID is required.");
  }

  return withDatabase(env, (sql) =>
    sql.begin(async (tx) => {
      await tx`select set_config('app.user_id', ${userId}, true)`;
      return work(tx);
    }),
  );
}
