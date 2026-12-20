-- ============================================================
-- 1. Secure invitation details RPC
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_org_invitation_details(
  _invitation_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _user_id UUID;
  _user_email TEXT;
  _result JSONB;
BEGIN
  _user_id := auth.uid();

  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to view this invitation.';
  END IF;

  SELECT lower(u.email)
  INTO _user_email
  FROM auth.users AS u
  WHERE u.id = _user_id;

  IF _user_email IS NULL THEN
    RAISE EXCEPTION 'Could not verify your account email.';
  END IF;

  SELECT jsonb_build_object(
    'id', i.id,
    'organization_id', i.organization_id,
    'organization_name', o.name,
    'inviter_name',
      COALESCE(
        NULLIF(p.full_name, ''),
        NULLIF(p.email, ''),
        NULLIF(u.email, ''),
        'An administrator'
      ),
    'inviter_email', COALESCE(p.email, u.email),
    'email', i.email,
    'role', i.role::TEXT,
    'status', i.status::TEXT,
    'expires_at', i.expires_at,
    'is_expired', i.expires_at <= NOW()
  )
  INTO _result
  FROM public.invitations AS i
  JOIN public.organizations AS o
    ON o.id = i.organization_id
  LEFT JOIN public.profiles AS p
    ON p.id = i.invited_by
  LEFT JOIN auth.users AS u
    ON u.id = i.invited_by
  WHERE i.id = _invitation_id
    AND lower(i.email) = _user_email;

  IF _result IS NULL THEN
    RAISE EXCEPTION
      'Invitation not found or it does not belong to your account.';
  END IF;

  RETURN _result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_org_invitation_details(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_org_invitation_details(UUID)
TO authenticated;


-- ============================================================
-- 2. Improved notification messages
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_notifications_from_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _invitation public.invitations%ROWTYPE;
  _recipient_id UUID;
  _name TEXT;
  _old_status TEXT;
  _new_status TEXT;
  _user_id UUID;
  _org_name TEXT;
  _actor_name TEXT;
  _target_name TEXT;
BEGIN
  SELECT COALESCE(NULLIF(o.name, ''), 'your organization')
  INTO _org_name
  FROM public.organizations AS o
  WHERE o.id = NEW.organization_id;

  _org_name := COALESCE(_org_name, 'your organization');

  SELECT COALESCE(
    NULLIF(p.full_name, ''),
    NULLIF(p.email, ''),
    NULLIF(u.email, ''),
    'A team member'
  )
  INTO _actor_name
  FROM auth.users AS u
  LEFT JOIN public.profiles AS p
    ON p.id = u.id
  WHERE u.id = NEW.actor_id;

  _actor_name := COALESCE(_actor_name, 'A team member');

  CASE NEW.action

    -- Invitation email successfully sent
    WHEN 'invitation_email_sent' THEN

      SELECT *
      INTO _invitation
      FROM public.invitations
      WHERE id = NEW.entity_id;

      IF FOUND THEN
        SELECT u.id
        INTO _recipient_id
        FROM auth.users AS u
        WHERE lower(u.email) = lower(_invitation.email)
        LIMIT 1;

        IF _recipient_id IS NOT NULL THEN
          INSERT INTO public.notifications (
            user_id,
            organization_id,
            activity_log_id,
            type,
            title,
            message,
            entity_type,
            entity_id,
            metadata
          )
          VALUES (
            _recipient_id,
            NEW.organization_id,
            NEW.id,
            'invitation',
            'You have a team invitation',
            _actor_name || ' invited you to join '
              || _org_name || ' as a '
              || initcap(_invitation.role::TEXT) || '.',
            'invitation',
            _invitation.id,
            jsonb_build_object(
              'email', _invitation.email,
              'role', _invitation.role::TEXT,
              'organization_name', _org_name,
              'inviter_name', _actor_name
            )
          )
          ON CONFLICT (user_id, activity_log_id) DO NOTHING;
        END IF;
      END IF;


    -- Invitation accepted
    WHEN 'invitation_accepted' THEN

      SELECT *
      INTO _invitation
      FROM public.invitations
      WHERE id = NEW.entity_id;

      IF FOUND
        AND _invitation.invited_by IS NOT NULL
        AND _invitation.invited_by IS DISTINCT FROM NEW.actor_id
      THEN
        INSERT INTO public.notifications (
          user_id,
          organization_id,
          activity_log_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata
        )
        VALUES (
          _invitation.invited_by,
          NEW.organization_id,
          NEW.id,
          'organization',
          'Invitation accepted',
          _actor_name || ' accepted the invitation to join '
            || _org_name || '.',
          'invitation',
          _invitation.id,
          jsonb_build_object(
            'email', _invitation.email,
            'organization_name', _org_name,
            'accepted_by', NEW.actor_id
          )
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END IF;


    -- New member joined
    WHEN 'member_joined' THEN

      _user_id := NULLIF(NEW.metadata ->> 'user_id', '')::UUID;

      SELECT COALESCE(
        NULLIF(p.full_name, ''),
        NULLIF(p.email, ''),
        NULLIF(u.email, ''),
        'A new member'
      )
      INTO _target_name
      FROM auth.users AS u
      LEFT JOIN public.profiles AS p
        ON p.id = u.id
      WHERE u.id = _user_id;

      _target_name := COALESCE(_target_name, 'A new member');

      FOR _recipient_id IN
        SELECT om.user_id
        FROM public.organization_members AS om
        WHERE om.organization_id = NEW.organization_id
          AND om.role::TEXT = 'admin'
          AND om.user_id IS DISTINCT FROM NEW.actor_id
          AND om.user_id IS DISTINCT FROM _user_id
      LOOP
        INSERT INTO public.notifications (
          user_id,
          organization_id,
          activity_log_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata
        )
        VALUES (
          _recipient_id,
          NEW.organization_id,
          NEW.id,
          'organization',
          'New team member joined',
          _target_name || ' joined ' || _org_name || '.',
          'organization_member',
          NEW.entity_id,
          NEW.metadata || jsonb_build_object(
            'organization_name', _org_name,
            'member_name', _target_name
          )
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    -- Member role changed
    WHEN 'member_role_changed' THEN

      _user_id := NULLIF(NEW.metadata ->> 'user_id', '')::UUID;

      IF _user_id IS NOT NULL
        AND _user_id IS DISTINCT FROM NEW.actor_id
      THEN
        INSERT INTO public.notifications (
          user_id,
          organization_id,
          activity_log_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata
        )
        VALUES (
          _user_id,
          NEW.organization_id,
          NEW.id,
          'organization',
          'Your team role changed',
          _actor_name || ' changed your role in '
            || _org_name || ' to '
            || initcap(COALESCE(
              NEW.metadata ->> 'new_role',
              'a new role'
            )) || '.',
          'organization_member',
          NEW.entity_id,
          NEW.metadata || jsonb_build_object(
            'organization_name', _org_name,
            'actor_name', _actor_name
          )
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END IF;


    -- Member removed
    WHEN 'member_removed' THEN

      _user_id := NULLIF(NEW.metadata ->> 'user_id', '')::UUID;

      SELECT COALESCE(
        NULLIF(p.full_name, ''),
        NULLIF(p.email, ''),
        NULLIF(u.email, ''),
        'A team member'
      )
      INTO _target_name
      FROM auth.users AS u
      LEFT JOIN public.profiles AS p
        ON p.id = u.id
      WHERE u.id = _user_id;

      _target_name := COALESCE(_target_name, 'A team member');

      FOR _recipient_id IN
        SELECT om.user_id
        FROM public.organization_members AS om
        WHERE om.organization_id = NEW.organization_id
          AND om.role::TEXT = 'admin'
          AND om.user_id IS DISTINCT FROM NEW.actor_id
      LOOP
        INSERT INTO public.notifications (
          user_id,
          organization_id,
          activity_log_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata
        )
        VALUES (
          _recipient_id,
          NEW.organization_id,
          NEW.id,
          'organization',
          'Team member removed',
          _target_name || ' was removed from '
            || _org_name || '.',
          'organization_member',
          NEW.entity_id,
          NEW.metadata || jsonb_build_object(
            'organization_name', _org_name,
            'member_name', _target_name
          )
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    -- Lead created
    WHEN 'lead_created' THEN

      _name := COALESCE(
        NULLIF(NEW.metadata ->> 'name', ''),
        'A lead'
      );

      FOR _recipient_id IN
        SELECT om.user_id
        FROM public.organization_members AS om
        WHERE om.organization_id = NEW.organization_id
          AND om.role::TEXT = 'admin'
          AND om.user_id IS DISTINCT FROM NEW.actor_id
      LOOP
        INSERT INTO public.notifications (
          user_id,
          organization_id,
          activity_log_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata
        )
        VALUES (
          _recipient_id,
          NEW.organization_id,
          NEW.id,
          'lead',
          'New lead created',
          _name || ' was added to ' || _org_name || '.',
          'lead',
          NEW.entity_id,
          NEW.metadata || jsonb_build_object(
            'organization_name', _org_name
          )
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    -- Lead status changed
    WHEN 'lead_status_changed' THEN

      _name := COALESCE(
        NULLIF(NEW.metadata ->> 'name', ''),
        'A lead'
      );

      _old_status := COALESCE(
        NEW.metadata ->> 'old_status',
        'unknown'
      );

      _new_status := COALESCE(
        NEW.metadata ->> 'new_status',
        'unknown'
      );

      FOR _recipient_id IN
        SELECT om.user_id
        FROM public.organization_members AS om
        WHERE om.organization_id = NEW.organization_id
          AND om.role::TEXT = 'admin'
          AND om.user_id IS DISTINCT FROM NEW.actor_id
      LOOP
        INSERT INTO public.notifications (
          user_id,
          organization_id,
          activity_log_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata
        )
        VALUES (
          _recipient_id,
          NEW.organization_id,
          NEW.id,
          'lead',
          'Lead status changed',
          _name || ' in ' || _org_name
            || ' changed from '
            || initcap(_old_status) || ' to '
            || initcap(_new_status) || '.',
          'lead',
          NEW.entity_id,
          NEW.metadata || jsonb_build_object(
            'organization_name', _org_name
          )
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    ELSE
      NULL;

  END CASE;

  RETURN NEW;
END;
$function$;