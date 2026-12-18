-- Secure, server-mediated opaque application sessions.
-- The raw bearer token is never stored in PostgreSQL. Only SHA-256(token) is stored.
-- Functions are SECURITY DEFINER and intentionally not executable by PUBLIC.
-- Grant EXECUTE only to the dedicated application DB role after provisioning.

CREATE OR REPLACE FUNCTION app.issue_auth_session(
  p_user_id uuid,
  p_token_hash text,
  p_expires_at timestamptz,
  p_user_agent text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  created_session_id uuid;
BEGIN
  IF p_user_id IS NULL
     OR p_token_hash IS NULL
     OR p_token_hash !~ '^[0-9a-f]{64}$'
     OR p_expires_at IS NULL
     OR p_expires_at <= pg_catalog.now()
     OR p_expires_at > pg_catalog.now() + interval '30 days' THEN
    RAISE EXCEPTION 'Invalid session parameters' USING ERRCODE = '22023';
  END IF;

  INSERT INTO app.auth_sessions (user_id, token_hash, expires_at, user_agent)
  VALUES (p_user_id, p_token_hash, p_expires_at, left(p_user_agent, 512))
  RETURNING id INTO created_session_id;

  RETURN created_session_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.resolve_auth_session(
  p_raw_token text
) RETURNS TABLE(session_id uuid, user_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  token_digest text;
BEGIN
  -- A 32-byte base64url token is 43 characters. Reject malformed input early.
  IF p_raw_token IS NULL
     OR length(p_raw_token) <> 43
     OR p_raw_token !~ '^[A-Za-z0-9_-]{43}$' THEN
    RETURN;
  END IF;

  token_digest := pg_catalog.encode(
    public.digest(p_raw_token, 'sha256'),
    'hex'
  );

  RETURN QUERY
    UPDATE app.auth_sessions AS s
       SET last_seen_at = pg_catalog.now()
     WHERE s.token_hash = token_digest
       AND s.revoked_at IS NULL
       AND s.expires_at > pg_catalog.now()
    RETURNING s.id, s.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.revoke_auth_session(
  p_raw_token text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  token_digest text;
  affected integer;
BEGIN
  IF p_raw_token IS NULL
     OR length(p_raw_token) <> 43
     OR p_raw_token !~ '^[A-Za-z0-9_-]{43}$' THEN
    RETURN false;
  END IF;

  token_digest := pg_catalog.encode(
    public.digest(p_raw_token, 'sha256'),
    'hex'
  );

  UPDATE app.auth_sessions AS s
     SET revoked_at = pg_catalog.now()
   WHERE s.token_hash = token_digest
     AND s.revoked_at IS NULL;

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected = 1;
END;
$$;

REVOKE ALL ON FUNCTION app.issue_auth_session(uuid, text, timestamptz, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.resolve_auth_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.revoke_auth_session(text) FROM PUBLIC;

COMMENT ON FUNCTION app.issue_auth_session(uuid, text, timestamptz, text) IS
  'Trusted server-only session issuance. Accepts a SHA-256 hash, never a raw bearer token.';
COMMENT ON FUNCTION app.resolve_auth_session(text) IS
  'Trusted server-only opaque session resolution; hashes the raw cookie token internally and updates last_seen_at.';
COMMENT ON FUNCTION app.revoke_auth_session(text) IS
  'Trusted server-only revocation of the session represented by the supplied raw cookie token.';
