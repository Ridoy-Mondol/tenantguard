
CREATE OR REPLACE FUNCTION public.accept_org_invitation(
  _token_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _user_id UUID := auth.uid();
  _user_email TEXT;
  _invitation RECORD;
BEGIN
  -- Require an authenticated user.
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to accept an invitation';
  END IF;

  -- Validate the invitation token hash.
  IF _token_hash IS NULL
     OR _token_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid invitation token';
  END IF;

  -- Get the authenticated user's email.
  SELECT LOWER(u.email)
  INTO _user_email
  FROM auth.users AS u
  WHERE u.id = _user_id;

  IF _user_email IS NULL THEN
    RAISE EXCEPTION 'Could not identify your account email';
  END IF;

  -- Lock the invitation while processing acceptance.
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

  -- The signed-in account must match the invited email.
  IF LOWER(_invitation.email) <> _user_email THEN
    RAISE EXCEPTION 'This invitation belongs to a different email address';
  END IF;

  -- Allow safe retries if this user already accepted the invitation.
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

  -- Add the user to the organization.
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

  -- Mark the invitation as accepted.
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

REVOKE ALL ON FUNCTION public.accept_org_invitation(TEXT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.accept_org_invitation(TEXT)
TO authenticated;
