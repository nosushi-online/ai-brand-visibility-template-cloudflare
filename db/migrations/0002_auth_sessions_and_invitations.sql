-- heyBoss.HERE authentication and organization invitation primitives.
-- This migration defines storage only. It does not activate authentication until
-- the application validates tokens, hashes bearer secrets, and uses a trusted DB role.

CREATE TABLE IF NOT EXISTS app.auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  user_agent text,
  CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS auth_sessions_user_active_idx
  ON app.auth_sessions(user_id, expires_at DESC)
  WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS app.auth_email_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email','password_reset','sign_in')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS auth_email_tokens_user_purpose_idx
  ON app.auth_email_tokens(user_id, purpose, expires_at DESC)
  WHERE consumed_at IS NULL;

CREATE TABLE IF NOT EXISTS app.organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin','editor','analyst','client_viewer')),
  token_hash char(64) NOT NULL UNIQUE,
  invited_by uuid NOT NULL REFERENCES app.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,
  CHECK (expires_at > created_at),
  UNIQUE (organization_id, email)
);

CREATE INDEX IF NOT EXISTS organization_invitations_pending_idx
  ON app.organization_invitations(organization_id, expires_at)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

ALTER TABLE app.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.auth_email_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.organization_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_self_read ON app.users
  FOR SELECT USING (id = app.current_user_id());
CREATE POLICY users_self_update ON app.users
  FOR UPDATE USING (id = app.current_user_id())
  WITH CHECK (id = app.current_user_id());

CREATE POLICY auth_sessions_self_read ON app.auth_sessions
  FOR SELECT USING (user_id = app.current_user_id());
CREATE POLICY auth_sessions_self_revoke ON app.auth_sessions
  FOR UPDATE USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());

-- Email tokens intentionally have no end-user RLS policy. Token issuance,
-- lookup, consumption and revocation must run through a trusted server-only DB role.
-- Invitation reads and writes are restricted to organization owners/admins.
CREATE POLICY invitations_admin_read ON app.organization_invitations
  FOR SELECT USING (app.has_org_role(organization_id, ARRAY['owner','admin']));
CREATE POLICY invitations_admin_manage ON app.organization_invitations
  FOR ALL USING (app.has_org_role(organization_id, ARRAY['owner','admin']))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['owner','admin']));
