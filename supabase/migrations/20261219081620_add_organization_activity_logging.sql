-- =========================================================
-- TenantGuard: Organization activity logging
-- =========================================================

-- 1. Lead activity
CREATE OR REPLACE FUNCTION public.log_lead_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _actor_id UUID;
  _action TEXT;
  _metadata JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    _actor_id := COALESCE(auth.uid(), NEW.created_by);

    _metadata := jsonb_build_object(
      'name', NEW.name,
      'company', NEW.company,
      'status', NEW.status::text
    );

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      NEW.organization_id, _actor_id, 'lead_created',
      'lead', NEW.id, _metadata
    );

    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN

    -- Ignore updates that only change updated_at.
    IF (to_jsonb(NEW) - 'updated_at')
       IS NOT DISTINCT FROM
       (to_jsonb(OLD) - 'updated_at') THEN
      RETURN NEW;
    END IF;

    _actor_id := COALESCE(auth.uid(), NEW.updated_by, OLD.updated_by);

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      _action := 'lead_status_changed';
    ELSE
      _action := 'lead_updated';
    END IF;

    _metadata := jsonb_build_object(
      'name', NEW.name,
      'company', NEW.company,
      'old_status', OLD.status::text,
      'new_status', NEW.status::text,
      'old_name', OLD.name,
      'new_name', NEW.name
    );

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      NEW.organization_id, _actor_id, _action,
      'lead', NEW.id, _metadata
    );

    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    _actor_id := COALESCE(auth.uid(), OLD.updated_by, OLD.created_by);

    _metadata := jsonb_build_object(
      'name', OLD.name,
      'company', OLD.company,
      'status', OLD.status::text
    );

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      OLD.organization_id, _actor_id, 'lead_deleted',
      'lead', OLD.id, _metadata
    );

    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;


-- 2. Organization membership activity
CREATE OR REPLACE FUNCTION public.log_membership_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _actor_id UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    _actor_id := auth.uid();

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      NEW.organization_id,
      _actor_id,
      'member_joined',
      'organization_member',
      NEW.id,
      jsonb_build_object(
        'user_id', NEW.user_id,
        'role', NEW.role::text
      )
    );

    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN

    IF NEW.role IS NOT DISTINCT FROM OLD.role THEN
      RETURN NEW;
    END IF;

    _actor_id := auth.uid();

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      NEW.organization_id,
      _actor_id,
      'member_role_changed',
      'organization_member',
      NEW.id,
      jsonb_build_object(
        'user_id', NEW.user_id,
        'old_role', OLD.role::text,
        'new_role', NEW.role::text
      )
    );

    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    _actor_id := auth.uid();

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      OLD.organization_id,
      _actor_id,
      'member_removed',
      'organization_member',
      OLD.id,
      jsonb_build_object(
        'user_id', OLD.user_id,
        'role', OLD.role::text
      )
    );

    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;


-- 3. Invitation activity
CREATE OR REPLACE FUNCTION public.log_invitation_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _action TEXT;
  _actor_id UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    _actor_id := COALESCE(auth.uid(), NEW.invited_by);

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      NEW.organization_id,
      _actor_id,
      'invitation_created',
      'invitation',
      NEW.id,
      jsonb_build_object(
        'email', NEW.email,
        'role', NEW.role::text
      )
    );

    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN

    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
      RETURN NEW;
    END IF;

    _action := CASE NEW.status::text
      WHEN 'accepted' THEN 'invitation_accepted'
      WHEN 'revoked' THEN 'invitation_revoked'
      WHEN 'expired' THEN 'invitation_expired'
      ELSE 'invitation_updated'
    END;

    _actor_id := CASE NEW.status::text
      WHEN 'accepted' THEN COALESCE(auth.uid(), NEW.accepted_by)
      WHEN 'revoked' THEN auth.uid()
      ELSE NULL
    END;

    INSERT INTO public.activity_logs (
      organization_id, actor_id, action,
      entity_type, entity_id, metadata
    )
    VALUES (
      NEW.organization_id,
      _actor_id,
      _action,
      'invitation',
      NEW.id,
      jsonb_build_object(
        'email', NEW.email,
        'role', NEW.role::text,
        'status', NEW.status::text
      )
    );

    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;


-- 4. Attach triggers
CREATE TRIGGER log_lead_activity_trigger
AFTER INSERT OR UPDATE OR DELETE
ON public.leads
FOR EACH ROW
EXECUTE FUNCTION public.log_lead_activity();

CREATE TRIGGER log_membership_activity_trigger
AFTER INSERT OR UPDATE OR DELETE
ON public.organization_members
FOR EACH ROW
EXECUTE FUNCTION public.log_membership_activity();

CREATE TRIGGER log_invitation_activity_trigger
AFTER INSERT OR UPDATE
ON public.invitations
FOR EACH ROW
EXECUTE FUNCTION public.log_invitation_activity();


-- 5. Prevent direct execution of trigger functions
REVOKE ALL ON FUNCTION public.log_lead_activity()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.log_membership_activity()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.log_invitation_activity()
FROM PUBLIC, anon, authenticated;