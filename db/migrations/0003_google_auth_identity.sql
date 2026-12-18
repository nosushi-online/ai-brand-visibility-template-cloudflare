-- Google OpenID Connect identities for heyBoss.HERE sign-in.
-- Separate from app.google_connections, which stores Google Business Profile access.
-- Apply through the migration runner after 0001 and 0002.

CREATE TABLE IF NOT EXISTS app.google_auth_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  google_subject text NOT NULL UNIQUE,
  email text NOT NULL,
  email_verified boolean NOT NULL DEFAULT false,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, google_subject)
);

CREATE INDEX IF NOT EXISTS google_auth_identities_user_idx
  ON app.google_auth_identities(user_id);

ALTER TABLE app.google_auth_identities ENABLE ROW LEVEL SECURITY;
CREATE POLICY google_auth_identity_self_read ON app.google_auth_identities
  FOR SELECT USING (user_id = app.current_user_id());

-- Identity linking and unlinking must be performed by trusted server code only.
-- No client INSERT/UPDATE/DELETE policy is intentionally provided.
