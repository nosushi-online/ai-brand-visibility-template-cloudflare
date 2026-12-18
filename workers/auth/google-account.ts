import { withDatabase, type PostgresEnv } from "../db";
import type { VerifiedGoogleIdentity } from "./google-id-token";

/**
 * Bootstrap or retrieve the heyBoss.HERE account for a cryptographically
 * verified Google identity. Existing users are never linked by email alone:
 * the database function raises GOOGLE_ACCOUNT_LINK_REQUIRED in that case.
 */
export async function provisionGoogleUser(
  env: PostgresEnv,
  identity: VerifiedGoogleIdentity,
): Promise<string> {
  if (identity.emailVerified !== true || !identity.subject || !identity.email) {
    throw new Error("A verified Google identity is required.");
  }

  const rows = await withDatabase(env, (sql) =>
    sql<{ user_id: string }[]>\`select app.provision_google_user(
      \${identity.subject},
      \${identity.email},
      \${identity.emailVerified},
      \${identity.displayName},
      \${identity.avatarUrl}
    ) as user_id\`,
  );

  const userId = rows[0]?.user_id;
  if (!userId) throw new Error("Google account provisioning did not return a user ID.");
  return userId;
}
