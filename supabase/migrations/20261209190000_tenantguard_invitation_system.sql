
-- ============================================================
-- TENANTGUARD: COMPLETE INVITATION SYSTEM
-- Existing email/password users: accept, no password setup.
-- Existing Google users: accept, no password setup.
-- New OTP users: accept, then create a password.
-- ============================================================

-- The invitations table already exists in the initial schema.
-- This migration adds only the supporting functions and indexes.

CREATE INDEX IF NOT EXISTS idx_invitations_pending_email
ON public.invitations (LOWER(BTRIM(email)))
WHERE status = 'pending';

-- ------------------------------------------------------------
-- 1. CREATE INVITATION
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_org_invitation(
  _organization_id UUID,
  _email TEXT,
  _role public.organization_role,
  _token_hash TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _invitation_id UUID;
  _normalized_email TEXT;
BEGIN
  _normalized_email := LOWER(BTRIM(_email));

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in';
  END IF;

  IF NOT public.is_org_admin(_organization_id) THEN
    RAISE EXCEPTION 'Only organization admins can invite members';
  END IF;

  IF _normalized_email IS NULL OR _normalized_email = '' THEN
    RAISE EXCEPTION 'A valid email address is required';
  END IF;

  IF _token_hash IS NULL OR _token_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid invitation token';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM auth.users AS u
    JOIN public.organization_members AS m
      ON m.user_id = u.id
    WHERE m.organization_id = _organization_id
      AND LOWER(BTRIM(u.email)) = _normalized_email
  ) THEN
    RAISE EXCEPTION 'This user is already a member of the organization';
  END IF;

  -- An expired pending invitation should not block a new invitation.
  UPDATE public.invitations
  SET status = 'expired'
  WHERE organization_id = _organization_id
    AND LOWER(BTRIM(email)) = _normalized_email
    AND status = 'pending'
    AND expires_at <= NOW();

  INSERT INTO public.invitations (
    organization_id,
    email,
    role,
    token_hash,
    invited_by,
    expires_at
  )
  VALUES (
    _organization_id,
    _normalized_email,
    _role,
    _token_hash,
    auth.uid(),
    NOW() + INTERVAL '7 days'
  )
  RETURNING id INTO _invitation_id;

  RETURN _invitation_id;
END;
$$;

-- ------------------------------------------------------------
-- 2. LIST ORGANIZATION INVITATIONS
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.list_org_invitations(
  _organization_id UUID
)
RETURNS TABLE (
  id UUID,
  email TEXT,
  role public.organization_role,
  status public.invitation_status,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in';
  END IF;

  IF NOT public.is_org_admin(_organization_id) THEN
    RAISE EXCEPTION 'Only organization admins can view invitations';
  END IF;

  RETURN QUERY
  SELECT
    i.id,
    i.email,
    i.role,
    CASE
      WHEN i.status = 'pending' AND i.expires_at <= NOW()
        THEN 'expired'::public.invitation_status
      ELSE i.status
    END,
    i.expires_at,
    i.created_at
  FROM public.invitations AS i
  WHERE i.organization_id = _organization_id
  ORDER BY i.created_at DESC;
END;
$$;

-- ------------------------------------------------------------
-- 3. REVOKE INVITATION
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.revoke_org_invitation(
  _invitation_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _organization_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in';
  END IF;

  SELECT organization_id
  INTO _organization_id
  FROM public.invitations
  WHERE id = _invitation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF NOT public.is_org_admin(_organization_id) THEN
    RAISE EXCEPTION 'Only organization admins can revoke invitations';
  END IF;

  UPDATE public.invitations
  SET
    status = 'revoked',
    revoked_at = NOW()
  WHERE id = _invitation_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation is no longer pending';
  END IF;
END;
$$;

-- ------------------------------------------------------------
-- 4. ACCEPT INVITATION
-- ------------------------------------------------------------


CREATE OR REPLACE FUNCTION public.accept_org_invitation(
  _token_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _user_id UUID := auth.uid();
  _user_email TEXT;
  _invitation RECORD;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to accept an invitation';
  END IF;

  IF _token_hash IS NULL
     OR _token_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid invitation token';
  END IF;

  SELECT LOWER(u.email)
  INTO _user_email
  FROM auth.users AS u
  WHERE u.id = _user_id;

  IF _user_email IS NULL THEN
    RAISE EXCEPTION 'Could not identify your account email';
  END IF;

  SELECT
    i.id,
    i.organization_id,
    i.email,
    i.role,
    i.status,
    i.expires_at,
    i.accepted_by
  INTO _invitation
  FROM public.invitations AS i
  WHERE i.token_hash = _token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF LOWER(BTRIM(_invitation.email)) <> _user_email THEN
    RAISE EXCEPTION 'This invitation belongs to a different email address';
  END IF;

  IF _invitation.status = 'accepted' THEN
    IF _invitation.accepted_by = _user_id
       AND EXISTS (
         SELECT 1
         FROM public.organization_members AS om
         WHERE om.organization_id = _invitation.organization_id
           AND om.user_id = _user_id
       ) THEN
      RETURN jsonb_build_object(
        'organization_id', _invitation.organization_id
      );
    END IF;

    RAISE EXCEPTION 'This invitation has already been accepted';
  END IF;

  IF _invitation.status <> 'pending' THEN
    RAISE EXCEPTION 'This invitation is no longer active';
  END IF;

  IF _invitation.expires_at <= NOW() THEN
    RAISE EXCEPTION 'This invitation has expired';
  END IF;

  INSERT INTO public.organization_members (
    organization_id,
    user_id,
    role
  )
  VALUES (
    _invitation.organization_id,
    _user_id,
    _invitation.role
  )
  ON CONFLICT (organization_id, user_id) DO NOTHING;

  UPDATE public.invitations
  SET
    status = 'accepted',
    accepted_by = _user_id,
    accepted_at = NOW()
  WHERE id = _invitation.id;

  RETURN jsonb_build_object(
    'organization_id', _invitation.organization_id
  );
END;
$$;


-- ------------------------------------------------------------
-- 5. FUNCTION PERMISSIONS
-- ------------------------------------------------------------

REVOKE ALL ON FUNCTION public.create_org_invitation(
  UUID, TEXT, public.organization_role, TEXT
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_org_invitation(
  UUID, TEXT, public.organization_role, TEXT
) TO authenticated;

REVOKE ALL ON FUNCTION public.list_org_invitations(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.list_org_invitations(UUID)
TO authenticated;

REVOKE ALL ON FUNCTION public.revoke_org_invitation(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.revoke_org_invitation(UUID)
TO authenticated;

REVOKE ALL ON FUNCTION public.accept_org_invitation(TEXT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.accept_org_invitation(TEXT)
TO authenticated;

-- Invitations remain inaccessible through direct table access.
REVOKE ALL ON TABLE public.invitations FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
