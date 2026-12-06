-- =====================================================
-- SECURITY FIX: Function execution permissions
-- =====================================================

-- Remove unnecessary direct execution permissions from
-- trigger functions. Existing triggers remain attached.

REVOKE EXECUTE ON FUNCTION public.handle_auth_user()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.handle_new_organization()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.prevent_org_creator_change()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.prevent_tenant_scope_change()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.set_updated_at()
FROM PUBLIC, anon, authenticated;


-- Restrict membership helper functions.
-- Authenticated users need these for RLS policy evaluation.

REVOKE EXECUTE ON FUNCTION public.is_org_member(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_org_member(uuid)
TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_org_admin(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_org_admin(uuid)
TO authenticated;


-- The role-management function is available to authenticated
-- users, but its internal authorization check restricts
-- successful execution to organization admins.

REVOKE EXECUTE ON FUNCTION public.change_org_member_role(uuid, uuid, public.organization_role)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.change_org_member_role(uuid, uuid, public.organization_role)
TO authenticated;


-- =====================================================
-- SECURITY FIX: Serialize organization role changes
-- =====================================================

CREATE OR REPLACE FUNCTION public.change_org_member_role(
  _organization_id uuid,
  _user_id uuid,
  _new_role public.organization_role
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _current_role public.organization_role;
  _admin_count INTEGER;
BEGIN
  -- Lock the organization row so concurrent role changes
  -- within the same organization are serialized.
  PERFORM 1
  FROM public.organizations
  WHERE id = _organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found';
  END IF;

  -- Verify that the current user is an organization admin.
  IF NOT public.is_org_admin(_organization_id) THEN
    RAISE EXCEPTION 'Only organization admins can change member roles';
  END IF;

  -- Prevent users from changing their own role.
  IF _user_id = (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'You cannot change your own role';
  END IF;

  -- Lock the target membership row.
  SELECT role
  INTO _current_role
  FROM public.organization_members
  WHERE organization_id = _organization_id
    AND user_id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization member not found';
  END IF;

  -- Prevent removal of the last organization admin.
  IF _current_role = 'admin' AND _new_role = 'member' THEN
    SELECT COUNT(*)
    INTO _admin_count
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
$function$;