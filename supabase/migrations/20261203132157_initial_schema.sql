
-- =========================================================
-- TENANTGUARD - INITIAL DATABASE SCHEMA
-- PostgreSQL + Supabase Auth + Multi-tenant RLS
-- =========================================================

-- 1. ENUM TYPES
CREATE TYPE public.organization_role AS ENUM ('admin', 'member');

CREATE TYPE public.lead_status AS ENUM (
  'new', 'contacted', 'qualified', 'converted', 'lost'
);

CREATE TYPE public.note_visibility AS ENUM (
  'organization', 'private'
);

CREATE TYPE public.invitation_status AS ENUM (
  'pending', 'accepted', 'expired', 'revoked'
);

CREATE TYPE public.subscription_plan AS ENUM ('free', 'pro');

CREATE TYPE public.webhook_status AS ENUM (
  'pending', 'processing', 'processed', 'failed'
);

-- =========================================================
-- 2. PROFILES
-- Supabase Auth remains the source of truth for credentials.
-- =========================================================

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  email_verified_at TIMESTAMPTZ,
  auth_providers TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sync user information from Supabase Auth.
CREATE OR REPLACE FUNCTION public.handle_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    avatar_url,
    email_verified_at,
    auth_providers
  )
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'avatar_url',
    NEW.email_confirmed_at,
    COALESCE(
      ARRAY(
        SELECT jsonb_array_elements_text(
          COALESCE(
            NEW.raw_app_meta_data -> 'providers',
            '[]'::jsonb
          )
        )
      ),
      ARRAY[]::TEXT[]
    )
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    email_verified_at = EXCLUDED.email_verified_at,
    auth_providers = EXCLUDED.auth_providers,
    updated_at = NOW();

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_or_updated
AFTER INSERT OR UPDATE ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_auth_user();

-- =========================================================
-- 3. ORGANIZATIONS
-- =========================================================

CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  settings JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT organization_name_not_empty
    CHECK (length(trim(name)) > 0),

  CONSTRAINT organization_slug_format
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE UNIQUE INDEX idx_organizations_slug
ON public.organizations(LOWER(slug));

-- =========================================================
-- 4. ORGANIZATION MEMBERS
-- =========================================================

CREATE TABLE public.organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL
    REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL
    REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.organization_role NOT NULL DEFAULT 'member',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (organization_id, user_id),
  UNIQUE (user_id, organization_id)
);

CREATE INDEX idx_org_members_user
ON public.organization_members(user_id);

-- =========================================================
-- 5. RLS AUTHORIZATION HELPERS
-- SECURITY DEFINER avoids recursive membership policies.
-- =========================================================

CREATE OR REPLACE FUNCTION public.is_org_member(
  _organization_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE organization_id = _organization_id
      AND user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(
  _organization_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE organization_id = _organization_id
      AND user_id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_org_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_org_admin(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_org_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_admin(UUID) TO authenticated;

-- Automatically make the creator an organization admin.
CREATE OR REPLACE FUNCTION public.handle_new_organization()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.created_by IS NOT NULL THEN
    INSERT INTO public.organization_members (
      organization_id, user_id, role
    )
    VALUES (
      NEW.id, NEW.created_by, 'admin'
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_organization_created
AFTER INSERT ON public.organizations
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_organization();

-- =========================================================
-- 6. LEADS
-- =========================================================

CREATE TABLE public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL
    REFERENCES public.organizations(id) ON DELETE CASCADE,

  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  company TEXT,
  job_title TEXT,
  source TEXT,

  status public.lead_status NOT NULL DEFAULT 'new',

  estimated_value NUMERIC(12,2),
  currency VARCHAR(3),

  assigned_to UUID,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (id, organization_id),

  CONSTRAINT lead_name_not_empty
    CHECK (length(trim(name)) > 0),

  CONSTRAINT lead_value_nonnegative
    CHECK (estimated_value IS NULL OR estimated_value >= 0),

  CONSTRAINT lead_currency_format
    CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),

  CONSTRAINT lead_assignee_membership_fk
    FOREIGN KEY (assigned_to, organization_id)
    REFERENCES public.organization_members(user_id, organization_id)
    ON DELETE SET NULL (assigned_to)
);

CREATE INDEX idx_leads_org
ON public.leads(organization_id);

CREATE INDEX idx_leads_org_status
ON public.leads(organization_id, status);

CREATE INDEX idx_leads_assigned
ON public.leads(assigned_to);

CREATE INDEX idx_leads_created_at
ON public.leads(organization_id, created_at DESC);

-- =========================================================
-- 7. LEAD NOTES
-- =========================================================

CREATE TABLE public.lead_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  lead_id UUID NOT NULL,

  content TEXT NOT NULL,
  visibility public.note_visibility NOT NULL DEFAULT 'organization',

  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT lead_notes_lead_org_fk
    FOREIGN KEY (lead_id, organization_id)
    REFERENCES public.leads(id, organization_id)
    ON DELETE CASCADE,

  CONSTRAINT note_content_not_empty
    CHECK (length(trim(content)) > 0)
);

CREATE INDEX idx_lead_notes_lead
ON public.lead_notes(lead_id);

CREATE INDEX idx_lead_notes_org
ON public.lead_notes(organization_id);

-- =========================================================
-- 8. INVITATIONS
-- Tokens are hashed. Raw invitation tokens are never stored.
-- =========================================================

CREATE TABLE public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES public.organizations(id) ON DELETE CASCADE,

  email TEXT NOT NULL,
  role public.organization_role NOT NULL DEFAULT 'member',

  token_hash TEXT NOT NULL UNIQUE,

  status public.invitation_status NOT NULL DEFAULT 'pending',

  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT invitation_email_not_empty
    CHECK (length(trim(email)) > 0)
);

CREATE INDEX idx_invitations_org
ON public.invitations(organization_id);

CREATE INDEX idx_invitations_email
ON public.invitations(LOWER(email));

CREATE UNIQUE INDEX idx_unique_pending_invitation
ON public.invitations(organization_id, LOWER(email))
WHERE status = 'pending';

-- =========================================================
-- 9. SUBSCRIPTIONS
-- Stripe subscription information.
-- =========================================================

CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL UNIQUE
    REFERENCES public.organizations(id) ON DELETE CASCADE,

  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  stripe_price_id TEXT,

  plan public.subscription_plan NOT NULL DEFAULT 'free',

  status TEXT NOT NULL DEFAULT 'inactive'
    CHECK (status IN (
      'inactive',
      'incomplete',
      'incomplete_expired',
      'trialing',
      'active',
      'past_due',
      'canceled',
      'unpaid',
      'paused'
    )),

  currency VARCHAR(3),
  billing_interval TEXT
    CHECK (
      billing_interval IS NULL
      OR billing_interval IN ('month', 'year')
    ),

  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  trial_start TIMESTAMPTZ,
  trial_end TIMESTAMPTZ,

  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  canceled_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_status
ON public.subscriptions(status);

-- =========================================================
-- 10. STRIPE WEBHOOK EVENTS
-- =========================================================

CREATE TABLE public.stripe_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,

  payload JSONB,

  status public.webhook_status NOT NULL DEFAULT 'pending',

  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,

  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT webhook_attempts_nonnegative
    CHECK (attempts >= 0)
);

CREATE INDEX idx_webhook_status_created
ON public.stripe_webhook_events(status, created_at);

-- =========================================================
-- 11. ACTIVITY LOGS
-- =========================================================

CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES public.organizations(id) ON DELETE CASCADE,

  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,

  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_org_created
ON public.activity_logs(organization_id, created_at DESC);

CREATE INDEX idx_activity_actor
ON public.activity_logs(actor_id);

-- =========================================================
-- 12. UPDATED_AT TRIGGER
-- =========================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER organizations_updated_at
BEFORE UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER leads_updated_at
BEFORE UPDATE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER notes_updated_at
BEFORE UPDATE ON public.lead_notes
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER subscriptions_updated_at
BEFORE UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================
-- 13. PREVENT TENANT OWNERSHIP CHANGES
-- =========================================================

CREATE OR REPLACE FUNCTION public.prevent_tenant_scope_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id THEN
    RAISE EXCEPTION 'Changing organization ownership is not allowed';
  END IF;

  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Changing the original creator is not allowed';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_lead_tenant
BEFORE UPDATE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.prevent_tenant_scope_change();

CREATE TRIGGER protect_note_tenant
BEFORE UPDATE ON public.lead_notes
FOR EACH ROW EXECUTE FUNCTION public.prevent_tenant_scope_change();

-- Protect organization creator ownership.
CREATE OR REPLACE FUNCTION public.prevent_org_creator_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Changing organization creator is not allowed';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_org_creator
BEFORE UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.prevent_org_creator_change();

-- =========================================================
-- 14. SECURE ORGANIZATION ROLE MANAGEMENT
-- Role changes must use this function, not direct table updates.
-- =========================================================

CREATE OR REPLACE FUNCTION public.change_org_member_role(
  _organization_id UUID,
  _user_id UUID,
  _new_role public.organization_role
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _current_role public.organization_role;
  _admin_count INTEGER;
BEGIN
  IF NOT public.is_org_admin(_organization_id) THEN
    RAISE EXCEPTION 'Only organization admins can change member roles';
  END IF;

  IF _user_id = (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'You cannot change your own role';
  END IF;

  SELECT role INTO _current_role
  FROM public.organization_members
  WHERE organization_id = _organization_id
    AND user_id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization member not found';
  END IF;

  IF _current_role = 'admin' AND _new_role = 'member' THEN
    SELECT COUNT(*) INTO _admin_count
    FROM public.organization_members
    WHERE organization_id = _organization_id
      AND role = 'admin';

    IF _admin_count <= 1 THEN
      RAISE EXCEPTION 'An organization must have at least one admin';
    END IF;
  END IF;

  UPDATE public.organization_members
  SET role = _new_role
  WHERE organization_id = _organization_id
    AND user_id = _user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.change_org_member_role(
  UUID, UUID, public.organization_role
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.change_org_member_role(
  UUID, UUID, public.organization_role
) TO authenticated;

-- =========================================================
-- 15. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- =========================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- 16. PROFILE POLICIES
-- =========================================================

CREATE POLICY "Users can view own or teammate profiles"
ON public.profiles
FOR SELECT TO authenticated
USING (
  id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1
    FROM public.organization_members mine
    JOIN public.organization_members other
      ON mine.organization_id = other.organization_id
    WHERE mine.user_id = (SELECT auth.uid())
      AND other.user_id = profiles.id
  )
);

CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));

-- =========================================================
-- 17. ORGANIZATION POLICIES
-- =========================================================

CREATE POLICY "Members can view their organizations"
ON public.organizations
FOR SELECT TO authenticated
USING (public.is_org_member(id));

CREATE POLICY "Users can create organizations"
ON public.organizations
FOR INSERT TO authenticated
WITH CHECK (created_by = (SELECT auth.uid()));

CREATE POLICY "Admins can update organizations"
ON public.organizations
FOR UPDATE TO authenticated
USING (public.is_org_admin(id))
WITH CHECK (public.is_org_admin(id));

CREATE POLICY "Admins can delete organizations"
ON public.organizations
FOR DELETE TO authenticated
USING (public.is_org_admin(id));

-- =========================================================
-- 18. ORGANIZATION MEMBER POLICIES
-- =========================================================

CREATE POLICY "Members can view organization members"
ON public.organization_members
FOR SELECT TO authenticated
USING (public.is_org_member(organization_id));

CREATE POLICY "Admins can remove regular members"
ON public.organization_members
FOR DELETE TO authenticated
USING (
  public.is_org_admin(organization_id)
  AND role = 'member'
);

CREATE POLICY "Members can leave their organization"
ON public.organization_members
FOR DELETE TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND role = 'member'
);

-- No direct INSERT or UPDATE policy.
-- Membership creation and role changes use trusted flows.

-- =========================================================
-- 19. LEAD POLICIES
-- =========================================================

CREATE POLICY "Members can view organization leads"
ON public.leads
FOR SELECT TO authenticated
USING (public.is_org_member(organization_id));

CREATE POLICY "Members can create leads"
ON public.leads
FOR INSERT TO authenticated
WITH CHECK (
  public.is_org_member(organization_id)
  AND created_by = (SELECT auth.uid())
  AND (
    assigned_to IS NULL
    OR EXISTS (
      SELECT 1
      FROM public.organization_members
      WHERE organization_id = leads.organization_id
        AND user_id = leads.assigned_to
    )
  )
);

CREATE POLICY "Members can update leads"
ON public.leads
FOR UPDATE TO authenticated
USING (public.is_org_member(organization_id))
WITH CHECK (public.is_org_member(organization_id));

CREATE POLICY "Members can delete leads"
ON public.leads
FOR DELETE TO authenticated
USING (public.is_org_member(organization_id));

-- =========================================================
-- 20. LEAD NOTE POLICIES
-- Private notes are visible only to their creator.
-- Organization notes are visible to all organization members.
-- =========================================================

CREATE POLICY "Members can view permitted notes"
ON public.lead_notes
FOR SELECT TO authenticated
USING (
  public.is_org_member(organization_id)
  AND (
    visibility = 'organization'
    OR created_by = (SELECT auth.uid())
  )
);

CREATE POLICY "Members can create notes"
ON public.lead_notes
FOR INSERT TO authenticated
WITH CHECK (
  public.is_org_member(organization_id)
  AND created_by = (SELECT auth.uid())
);

CREATE POLICY "Authors can update their notes"
ON public.lead_notes
FOR UPDATE TO authenticated
USING (created_by = (SELECT auth.uid()))
WITH CHECK (
  created_by = (SELECT auth.uid())
  AND public.is_org_member(organization_id)
);

CREATE POLICY "Authors or admins can delete notes"
ON public.lead_notes
FOR DELETE TO authenticated
USING (
  created_by = (SELECT auth.uid())
  OR public.is_org_admin(organization_id)
);

-- =========================================================
-- 21. SUBSCRIPTION POLICIES
-- Only organization admins can view billing information.
-- Writes are reserved for trusted server-side Stripe logic.
-- =========================================================

CREATE POLICY "Admins can view subscriptions"
ON public.subscriptions
FOR SELECT TO authenticated
USING (public.is_org_admin(organization_id));

-- =========================================================
-- 22. ACTIVITY LOG POLICIES
-- Logs are readable by organization members.
-- Writes are reserved for trusted server-side logic.
-- =========================================================

CREATE POLICY "Members can view activity logs"
ON public.activity_logs
FOR SELECT TO authenticated
USING (public.is_org_member(organization_id));

-- =========================================================
-- 23. EXPLICIT API PERMISSIONS
-- RLS still controls which rows are accessible.
-- =========================================================

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url)
ON public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.organizations TO authenticated;

GRANT SELECT, DELETE
ON public.organization_members TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.leads TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.lead_notes TO authenticated;

GRANT SELECT
ON public.subscriptions TO authenticated;

GRANT SELECT
ON public.activity_logs TO authenticated;

-- Invitations and Stripe webhook events deliberately
-- have no direct authenticated API permissions.
-- Trusted server-side code will manage these tables.

-- ============================================================
-- SECURITY FIX 001: Restrict application-role table privileges
-- ============================================================

-- Remove excessive privileges from application roles.
REVOKE ALL PRIVILEGES
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;

REVOKE ALL PRIVILEGES
ON ALL SEQUENCES IN SCHEMA public
FROM anon, authenticated;

-- Restrict default privileges for future tables created by postgres.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
REVOKE ALL ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres
IN SCHEMA public
REVOKE ALL ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres
REVOKE ALL ON SEQUENCES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres
IN SCHEMA public
REVOKE ALL ON SEQUENCES FROM anon, authenticated;

-- Profiles: allow reading and updating permitted columns only.
GRANT SELECT ON TABLE public.profiles TO authenticated;

GRANT UPDATE (full_name, avatar_url)
ON TABLE public.profiles TO authenticated;

-- Organizations.
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.organizations TO authenticated;

-- Organization memberships.
GRANT SELECT, DELETE
ON TABLE public.organization_members TO authenticated;

-- Leads.
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.leads TO authenticated;

-- Lead notes.
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.lead_notes TO authenticated;

-- Subscriptions: read-only for authenticated users.
GRANT SELECT ON TABLE public.subscriptions TO authenticated;

-- Activity logs: read-only for authenticated users.
GRANT SELECT ON TABLE public.activity_logs TO authenticated;

-- Invitations and Stripe webhook events:
-- No direct application-role table privileges.

