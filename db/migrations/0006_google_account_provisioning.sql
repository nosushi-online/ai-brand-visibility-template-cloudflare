-- Trusted account bootstrap for a cryptographically verified Google OIDC identity.
-- Existing accounts are never linked by matching email alone.

CREATE OR REPLACE FUNCTION app.provision_google_user(
  p_google_subject text,
  p_email text,
  p_email_verified boolean,
  p_display_name text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
DECLARE
  normalized_email text;
  existing_user_id uuid;
  new_user_id uuid;
  new_organization_id uuid;
  organization_name text;
  organization_slug text;
BEGIN
  normalized_email := lower(btrim(coalesce(p_email, '')));

  IF p_google_subject IS NULL OR length(p_google_subject) < 1 OR length(p_google_subject) > 255
     OR normalized_email = '' OR length(normalized_email) > 320
     OR position('@' in normalized_email) < 2
     OR p_email_verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'A verified Google identity is required' USING ERRCODE = '22023';
  END IF;

  -- Existing provider identity: retain its immutable user link.
  SELECT i.user_id
    INTO existing_user_id
    FROM app.google_auth_identities AS i
   WHERE i.google_subject = p_google_subject;

  IF existing_user_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM app.users AS u
       WHERE lower(u.email) = normalized_email
         AND u.id <> existing_user_id
    ) THEN
      RAISE EXCEPTION 'GOOGLE_EMAIL_CONFLICT' USING ERRCODE = '23505';
    END IF;

    UPDATE app.users
       SET email = normalized_email,
           display_name = coalesce(nullif(btrim(p_display_name), ''), display_name),
           email_verified_at = coalesce(email_verified_at, pg_catalog.now()),
           updated_at = pg_catalog.now()
     WHERE id = existing_user_id;

    UPDATE app.google_auth_identities
       SET email = normalized_email,
           email_verified = true,
           display_name = nullif(btrim(p_display_name), ''),
           avatar_url = p_avatar_url,
           updated_at = pg_catalog.now()
     WHERE google_subject = p_google_subject;

    RETURN existing_user_id;
  END IF;

  -- A matching email is not proof of account ownership. Require a separate,
  -- authenticated account-linking flow instead of silently linking identities.
  IF EXISTS (
    SELECT 1 FROM app.users AS u WHERE lower(u.email) = normalized_email
  ) THEN
    RAISE EXCEPTION 'GOOGLE_ACCOUNT_LINK_REQUIRED' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO app.users (email, display_name, email_verified_at)
  VALUES (
    normalized_email,
    nullif(btrim(p_display_name), ''),
    pg_catalog.now()
  )
  RETURNING id INTO new_user_id;

  organization_name := coalesce(nullif(btrim(p_display_name), ''), 'Mon espace');
  organization_slug := pg_catalog.trim(both '-' from pg_catalog.regexp_replace(
    pg_catalog.lower(organization_name),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  IF organization_slug = '' THEN
    organization_slug := 'workspace';
  END IF;
  organization_slug := pg_catalog.left(organization_slug, 40) || '-' ||
    pg_catalog.substring(pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '') from 1 for 10);

  INSERT INTO app.organizations (name, slug, created_by)
  VALUES (organization_name, organization_slug, new_user_id)
  RETURNING id INTO new_organization_id;

  INSERT INTO app.organization_members (organization_id, user_id, role)
  VALUES (new_organization_id, new_user_id, 'owner');

  INSERT INTO app.subscriptions (organization_id, plan_key, status)
  VALUES (new_organization_id, 'starter', 'incomplete');

  INSERT INTO app.google_auth_identities (
    user_id, google_subject, email, email_verified, display_name, avatar_url
  ) VALUES (
    new_user_id,
    p_google_subject,
    normalized_email,
    true,
    nullif(btrim(p_display_name), ''),
    p_avatar_url
  );

  INSERT INTO app.audit_logs (
    organization_id, actor_user_id, action, resource_type, resource_id
  ) VALUES (
    new_organization_id, new_user_id, 'account.created', 'user', new_user_id::text
  );

  RETURN new_user_id;
END;
$$;

REVOKE ALL ON FUNCTION app.provision_google_user(text, text, boolean, text, text) FROM PUBLIC;

COMMENT ON FUNCTION app.provision_google_user(text, text, boolean, text, text) IS
  'Trusted server-only bootstrap for a verified Google OIDC identity. Refuses implicit email-based account linking.';
