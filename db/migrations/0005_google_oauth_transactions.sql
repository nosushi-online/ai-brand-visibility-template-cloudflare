-- Short-lived, one-time Google OIDC authorization transactions.
-- PKCE verifier is encrypted by the Worker with a dedicated AES-256-GCM key.
-- State, nonce and browser-binding values are stored only as SHA-256 digests.

CREATE TABLE IF NOT EXISTS app.google_oauth_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state_hash char(64) NOT NULL UNIQUE,
  nonce_hash char(64) NOT NULL,
  browser_binding_hash char(64) NOT NULL,
  pkce_verifier_ciphertext bytea NOT NULL,
  return_to text NOT NULL DEFAULT '/app',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (state_hash ~ '^[0-9a-f]{64}$'),
  CHECK (nonce_hash ~ '^[0-9a-f]{64}$'),
  CHECK (browser_binding_hash ~ '^[0-9a-f]{64}$'),
  CHECK (octet_length(pkce_verifier_ciphertext) BETWEEN 32 AND 512),
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '15 minutes'),
  CHECK (left(return_to, 1) = '/' AND left(return_to, 2) <> '//' AND position('://' in return_to) = 0)
);

CREATE INDEX IF NOT EXISTS google_oauth_transactions_expiry_idx
  ON app.google_oauth_transactions(expires_at)
  WHERE consumed_at IS NULL;

ALTER TABLE app.google_oauth_transactions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION app.create_google_oauth_transaction(
  p_state_hash text,
  p_nonce_hash text,
  p_browser_binding_hash text,
  p_pkce_verifier_ciphertext bytea,
  p_return_to text,
  p_expires_at timestamptz
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  transaction_id uuid;
BEGIN
  IF p_state_hash IS NULL OR p_state_hash !~ '^[0-9a-f]{64}
     OR p_pkce_verifier_ciphertext IS NULL
     OR octet_length(p_pkce_verifier_ciphertext) NOT BETWEEN 32 AND 512
     OR p_return_to IS NULL
     OR left(p_return_to, 1) <> '/'
     OR left(p_return_to, 2) = '//'
     OR position('://' in p_return_to) > 0
     OR p_expires_at IS NULL
     OR p_expires_at <= pg_catalog.now()
     OR p_expires_at > pg_catalog.now() + interval '15 minutes' THEN
    RAISE EXCEPTION 'Invalid Google OAuth transaction' USING ERRCODE = '22023';
  END IF;

  INSERT INTO app.google_oauth_transactions (
    state_hash, nonce_hash, browser_binding_hash,
    pkce_verifier_ciphertext, return_to, expires_at
  ) VALUES (
    p_state_hash, p_nonce_hash, p_browser_binding_hash,
    p_pkce_verifier_ciphertext, p_return_to, p_expires_at
  )
  RETURNING id INTO transaction_id;

  RETURN transaction_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.consume_google_oauth_transaction(
  p_raw_state text,
  p_raw_browser_binding text
) RETURNS TABLE(
  transaction_id uuid,
  nonce_hash char(64),
  pkce_verifier_ciphertext bytea,
  return_to text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  state_digest text;
  binding_digest text;
BEGIN
  IF p_raw_state IS NULL OR length(p_raw_state) <> 43
     OR p_raw_state !~ '^[A-Za-z0-9_-]{43}$'
     OR p_raw_browser_binding IS NULL OR length(p_raw_browser_binding) <> 43
     OR p_raw_browser_binding !~ '^[A-Za-z0-9_-]{43}$' THEN
    RETURN;
  END IF;

  state_digest := pg_catalog.encode(public.digest(p_raw_state, 'sha256'), 'hex');
  binding_digest := pg_catalog.encode(public.digest(p_raw_browser_binding, 'sha256'), 'hex');

  RETURN QUERY
    UPDATE app.google_oauth_transactions AS t
       SET consumed_at = pg_catalog.now()
     WHERE t.state_hash = state_digest
       AND t.browser_binding_hash = binding_digest
       AND t.consumed_at IS NULL
       AND t.expires_at > pg_catalog.now()
    RETURNING t.id, t.nonce_hash, t.pkce_verifier_ciphertext, t.return_to;
END;
$$;

REVOKE ALL ON FUNCTION app.create_google_oauth_transaction(text, text, text, bytea, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.consume_google_oauth_transaction(text, text) FROM PUBLIC;

COMMENT ON TABLE app.google_oauth_transactions IS
  'One-time Google OIDC transactions. State/nonce/binding are hashed; PKCE verifier is AES-GCM encrypted by the Worker.';

     OR p_nonce_hash IS NULL OR p_nonce_hash !~ '^[0-9a-f]{64}
     OR p_pkce_verifier_ciphertext IS NULL
     OR octet_length(p_pkce_verifier_ciphertext) NOT BETWEEN 32 AND 512
     OR p_return_to IS NULL
     OR left(p_return_to, 1) <> '/'
     OR left(p_return_to, 2) = '//'
     OR position('://' in p_return_to) > 0
     OR p_expires_at <= pg_catalog.now()
     OR p_expires_at > pg_catalog.now() + interval '15 minutes' THEN
    RAISE EXCEPTION 'Invalid Google OAuth transaction' USING ERRCODE = '22023';
  END IF;

  INSERT INTO app.google_oauth_transactions (
    state_hash, nonce_hash, browser_binding_hash,
    pkce_verifier_ciphertext, return_to, expires_at
  ) VALUES (
    p_state_hash, p_nonce_hash, p_browser_binding_hash,
    p_pkce_verifier_ciphertext, p_return_to, p_expires_at
  )
  RETURNING id INTO transaction_id;

  RETURN transaction_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.consume_google_oauth_transaction(
  p_raw_state text,
  p_raw_browser_binding text
) RETURNS TABLE(
  transaction_id uuid,
  nonce_hash char(64),
  pkce_verifier_ciphertext bytea,
  return_to text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  state_digest text;
  binding_digest text;
BEGIN
  IF p_raw_state IS NULL OR length(p_raw_state) <> 43
     OR p_raw_state !~ '^[A-Za-z0-9_-]{43}$'
     OR p_raw_browser_binding IS NULL OR length(p_raw_browser_binding) <> 43
     OR p_raw_browser_binding !~ '^[A-Za-z0-9_-]{43}$' THEN
    RETURN;
  END IF;

  state_digest := pg_catalog.encode(public.digest(p_raw_state, 'sha256'), 'hex');
  binding_digest := pg_catalog.encode(public.digest(p_raw_browser_binding, 'sha256'), 'hex');

  RETURN QUERY
    UPDATE app.google_oauth_transactions AS t
       SET consumed_at = pg_catalog.now()
     WHERE t.state_hash = state_digest
       AND t.browser_binding_hash = binding_digest
       AND t.consumed_at IS NULL
       AND t.expires_at > pg_catalog.now()
    RETURNING t.id, t.nonce_hash, t.pkce_verifier_ciphertext, t.return_to;
END;
$$;

REVOKE ALL ON FUNCTION app.create_google_oauth_transaction(text, text, text, bytea, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.consume_google_oauth_transaction(text, text) FROM PUBLIC;

COMMENT ON TABLE app.google_oauth_transactions IS
  'One-time Google OIDC transactions. State/nonce/binding are hashed; PKCE verifier is AES-GCM encrypted by the Worker.';

     OR p_browser_binding_hash IS NULL OR p_browser_binding_hash !~ '^[0-9a-f]{64}
     OR p_pkce_verifier_ciphertext IS NULL
     OR octet_length(p_pkce_verifier_ciphertext) NOT BETWEEN 32 AND 512
     OR p_return_to IS NULL
     OR left(p_return_to, 1) <> '/'
     OR left(p_return_to, 2) = '//'
     OR position('://' in p_return_to) > 0
     OR p_expires_at <= pg_catalog.now()
     OR p_expires_at > pg_catalog.now() + interval '15 minutes' THEN
    RAISE EXCEPTION 'Invalid Google OAuth transaction' USING ERRCODE = '22023';
  END IF;

  INSERT INTO app.google_oauth_transactions (
    state_hash, nonce_hash, browser_binding_hash,
    pkce_verifier_ciphertext, return_to, expires_at
  ) VALUES (
    p_state_hash, p_nonce_hash, p_browser_binding_hash,
    p_pkce_verifier_ciphertext, p_return_to, p_expires_at
  )
  RETURNING id INTO transaction_id;

  RETURN transaction_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.consume_google_oauth_transaction(
  p_raw_state text,
  p_raw_browser_binding text
) RETURNS TABLE(
  transaction_id uuid,
  nonce_hash char(64),
  pkce_verifier_ciphertext bytea,
  return_to text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  state_digest text;
  binding_digest text;
BEGIN
  IF p_raw_state IS NULL OR length(p_raw_state) <> 43
     OR p_raw_state !~ '^[A-Za-z0-9_-]{43}$'
     OR p_raw_browser_binding IS NULL OR length(p_raw_browser_binding) <> 43
     OR p_raw_browser_binding !~ '^[A-Za-z0-9_-]{43}$' THEN
    RETURN;
  END IF;

  state_digest := pg_catalog.encode(public.digest(p_raw_state, 'sha256'), 'hex');
  binding_digest := pg_catalog.encode(public.digest(p_raw_browser_binding, 'sha256'), 'hex');

  RETURN QUERY
    UPDATE app.google_oauth_transactions AS t
       SET consumed_at = pg_catalog.now()
     WHERE t.state_hash = state_digest
       AND t.browser_binding_hash = binding_digest
       AND t.consumed_at IS NULL
       AND t.expires_at > pg_catalog.now()
    RETURNING t.id, t.nonce_hash, t.pkce_verifier_ciphertext, t.return_to;
END;
$$;

REVOKE ALL ON FUNCTION app.create_google_oauth_transaction(text, text, text, bytea, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.consume_google_oauth_transaction(text, text) FROM PUBLIC;

COMMENT ON TABLE app.google_oauth_transactions IS
  'One-time Google OIDC transactions. State/nonce/binding are hashed; PKCE verifier is AES-GCM encrypted by the Worker.';

     OR p_pkce_verifier_ciphertext IS NULL
     OR octet_length(p_pkce_verifier_ciphertext) NOT BETWEEN 32 AND 512
     OR p_return_to IS NULL
     OR left(p_return_to, 1) <> '/'
     OR left(p_return_to, 2) = '//'
     OR position('://' in p_return_to) > 0
     OR p_expires_at <= pg_catalog.now()
     OR p_expires_at > pg_catalog.now() + interval '15 minutes' THEN
    RAISE EXCEPTION 'Invalid Google OAuth transaction' USING ERRCODE = '22023';
  END IF;

  INSERT INTO app.google_oauth_transactions (
    state_hash, nonce_hash, browser_binding_hash,
    pkce_verifier_ciphertext, return_to, expires_at
  ) VALUES (
    p_state_hash, p_nonce_hash, p_browser_binding_hash,
    p_pkce_verifier_ciphertext, p_return_to, p_expires_at
  )
  RETURNING id INTO transaction_id;

  RETURN transaction_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.consume_google_oauth_transaction(
  p_raw_state text,
  p_raw_browser_binding text
) RETURNS TABLE(
  transaction_id uuid,
  nonce_hash char(64),
  pkce_verifier_ciphertext bytea,
  return_to text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  state_digest text;
  binding_digest text;
BEGIN
  IF p_raw_state IS NULL OR length(p_raw_state) <> 43
     OR p_raw_state !~ '^[A-Za-z0-9_-]{43}$'
     OR p_raw_browser_binding IS NULL OR length(p_raw_browser_binding) <> 43
     OR p_raw_browser_binding !~ '^[A-Za-z0-9_-]{43}$' THEN
    RETURN;
  END IF;

  state_digest := pg_catalog.encode(public.digest(p_raw_state, 'sha256'), 'hex');
  binding_digest := pg_catalog.encode(public.digest(p_raw_browser_binding, 'sha256'), 'hex');

  RETURN QUERY
    UPDATE app.google_oauth_transactions AS t
       SET consumed_at = pg_catalog.now()
     WHERE t.state_hash = state_digest
       AND t.browser_binding_hash = binding_digest
       AND t.consumed_at IS NULL
       AND t.expires_at > pg_catalog.now()
    RETURNING t.id, t.nonce_hash, t.pkce_verifier_ciphertext, t.return_to;
END;
$$;

REVOKE ALL ON FUNCTION app.create_google_oauth_transaction(text, text, text, bytea, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.consume_google_oauth_transaction(text, text) FROM PUBLIC;

COMMENT ON TABLE app.google_oauth_transactions IS
  'One-time Google OIDC transactions. State/nonce/binding are hashed; PKCE verifier is AES-GCM encrypted by the Worker.';
