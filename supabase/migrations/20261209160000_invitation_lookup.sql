CREATE OR REPLACE FUNCTION public.get_invitation_details(
  _token_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _invitation RECORD;
  _account_exists BOOLEAN;
BEGIN
  IF _token_hash IS NULL
     OR _token_hash !~ '^[a-f0-9]{64}$'
  THEN
    RAISE EXCEPTION 'Invalid invitation token';
  END IF;

  SELECT
    i.id,
    i.email,
    i.organization_id,
    i.status,
    i.expires_at,
    o.name AS organization_name
  INTO _invitation
  FROM public.invitations AS i
  JOIN public.organizations AS o
    ON o.id = i.organization_id
  WHERE i.token_hash = _token_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF _invitation.status <> 'pending' THEN
    RAISE EXCEPTION 'This invitation is no longer active';
  END IF;

  IF _invitation.expires_at <= NOW() THEN
    UPDATE public.invitations
    SET status = 'expired'
    WHERE id = _invitation.id
      AND status = 'pending';

    RAISE EXCEPTION 'This invitation has expired';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.users AS u
    WHERE LOWER(u.email) = LOWER(_invitation.email)
  )
  INTO _account_exists;

  RETURN jsonb_build_object(
    'email', _invitation.email,
    'organization_id', _invitation.organization_id,
    'organization_name', _invitation.organization_name,
    'expires_at', _invitation.expires_at,
    'account_exists', _account_exists
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_invitation_details(TEXT)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_invitation_details(TEXT)
TO service_role;