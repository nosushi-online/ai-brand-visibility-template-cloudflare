-- heyBoss.HERE core PostgreSQL schema.
-- Apply with a migration runner. Application transactions must set app.user_id
-- after validating the authenticated session; never accept this value from a browser.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE IF NOT EXISTS app.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text,
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES app.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.organization_members (
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','editor','analyst','client_viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS app.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  website_url text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id)
);

CREATE TABLE IF NOT EXISTS app.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  client_id uuid,
  name text NOT NULL,
  primary_category text,
  address_line_1 text,
  address_line_2 text,
  locality text,
  region text,
  postal_code text,
  country_code char(2) NOT NULL DEFAULT 'FR',
  latitude double precision,
  longitude double precision,
  phone text,
  website_url text,
  description text,
  regular_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  special_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  services jsonb NOT NULL DEFAULT '[]'::jsonb,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  google_location_name text,
  google_sync_status text NOT NULL DEFAULT 'not_connected'
    CHECK (google_sync_status IN ('not_connected','pending','synced','error','reauth_required')),
  google_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, client_id) REFERENCES app.clients(organization_id, id)
);

CREATE TABLE IF NOT EXISTS app.google_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  google_account_name text,
  google_email text,
  refresh_token_ciphertext text NOT NULL,
  encryption_key_version text NOT NULL,
  granted_scopes text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'connected' CHECK (status IN ('connected','revoked','reauth_required','error')),
  last_sync_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  location_id uuid NOT NULL,
  provider text NOT NULL DEFAULT 'google',
  provider_review_id text NOT NULL,
  reviewer_name text,
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  review_text text,
  review_created_at timestamptz,
  provider_reply text,
  provider_replied_at timestamptz,
  sync_status text NOT NULL DEFAULT 'synced',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, location_id) REFERENCES app.locations(organization_id, id),
  UNIQUE (organization_id, provider, provider_review_id)
);

CREATE TABLE IF NOT EXISTS app.review_reply_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  review_id uuid NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','published','rejected')),
  created_by uuid REFERENCES app.users(id),
  approved_by uuid REFERENCES app.users(id),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, review_id) REFERENCES app.reviews(organization_id, id)
);

CREATE TABLE IF NOT EXISTS app.local_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  location_id uuid NOT NULL,
  post_type text NOT NULL CHECK (post_type IN ('update','event','offer')),
  title text,
  body text NOT NULL,
  media_url text,
  cta_type text,
  cta_url text,
  scheduled_at timestamptz,
  published_at timestamptz,
  provider_post_name text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','publishing','published','failed')),
  created_by uuid REFERENCES app.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, location_id) REFERENCES app.locations(organization_id, id)
);

CREATE TABLE IF NOT EXISTS app.ai_knowledge_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  location_id uuid NOT NULL,
  canonical_facts jsonb NOT NULL DEFAULT '{}'::jsonb,
  faq jsonb NOT NULL DEFAULT '[]'::jsonb,
  schema_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  crawlability_checks jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, location_id) REFERENCES app.locations(organization_id, id),
  UNIQUE (organization_id, location_id)
);

CREATE TABLE IF NOT EXISTS app.ai_visibility_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES app.organizations(id) ON DELETE CASCADE,
  location_id uuid NOT NULL,
  provider text NOT NULL,
  prompt text NOT NULL,
  response_excerpt text,
  brand_mentioned boolean,
  checked_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  FOREIGN KEY (organization_id, location_id) REFERENCES app.locations(organization_id, id)
);

CREATE TABLE IF NOT EXISTS app.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL UNIQUE REFERENCES app.organizations(id) ON DELETE CASCADE,
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  stripe_price_id text,
  plan_key text NOT NULL DEFAULT 'starter',
  status text NOT NULL DEFAULT 'incomplete',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.audit_logs (
  id bigserial PRIMARY KEY,
  organization_id uuid REFERENCES app.organizations(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES app.users(id),
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS locations_org_idx ON app.locations(organization_id);
CREATE INDEX IF NOT EXISTS reviews_location_created_idx ON app.reviews(location_id, review_created_at DESC);
CREATE INDEX IF NOT EXISTS ai_checks_location_date_idx ON app.ai_visibility_checks(location_id, checked_at DESC);
CREATE INDEX IF NOT EXISTS audit_org_date_idx ON app.audit_logs(organization_id, created_at DESC);

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app.is_org_member(target_org uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.organization_members m
    WHERE m.organization_id = target_org AND m.user_id = app.current_user_id()
  )
$$;

CREATE OR REPLACE FUNCTION app.has_org_role(target_org uuid, allowed_roles text[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.organization_members m
    WHERE m.organization_id = target_org
      AND m.user_id = app.current_user_id()
      AND m.role = ANY(allowed_roles)
  )
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'organizations','organization_members','clients','locations','google_connections',
    'reviews','review_reply_drafts','local_posts','ai_knowledge_profiles',
    'ai_visibility_checks','subscriptions','audit_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

CREATE POLICY organizations_member_read ON app.organizations
  FOR SELECT USING (app.is_org_member(id));
CREATE POLICY organizations_owner_update ON app.organizations
  FOR UPDATE USING (EXISTS (SELECT 1 FROM app.organization_members m WHERE m.organization_id=id AND m.user_id=app.current_user_id() AND m.role IN ('owner','admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM app.organization_members m WHERE m.organization_id=id AND m.user_id=app.current_user_id() AND m.role IN ('owner','admin')));

CREATE POLICY memberships_member_read ON app.organization_members
  FOR SELECT USING (app.is_org_member(organization_id));
CREATE POLICY memberships_admin_manage ON app.organization_members
  FOR ALL USING (app.has_org_role(organization_members.organization_id, ARRAY['owner','admin']))
  WITH CHECK (app.has_org_role(organization_members.organization_id, ARRAY['owner','admin']));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'clients','locations','google_connections','reviews','review_reply_drafts',
    'local_posts','ai_knowledge_profiles','ai_visibility_checks','subscriptions','audit_logs'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR SELECT USING (app.is_org_member(organization_id))',
      t || '_member_read', t
    );
  END LOOP;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'clients','locations','google_connections','reviews','review_reply_drafts',
    'local_posts','ai_knowledge_profiles','ai_visibility_checks'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR ALL USING (app.has_org_role(organization_id, ARRAY[''owner'',''admin'',''editor''])) WITH CHECK (app.has_org_role(organization_id, ARRAY[''owner'',''admin'',''editor'']))',
      t || '_editor_write', t
    );
  END LOOP;
END $$;

CREATE POLICY subscriptions_admin_write ON app.subscriptions
  FOR ALL USING (app.has_org_role(organization_id, ARRAY['owner','admin']))
  WITH CHECK (app.has_org_role(organization_id, ARRAY['owner','admin']));

CREATE POLICY audit_logs_admin_insert ON app.audit_logs
  FOR INSERT WITH CHECK (app.has_org_role(organization_id, ARRAY['owner','admin','editor']));
