
-- TenantGuard notifications
-- Additive migration. Does not reset or recreate existing tables.

-- ------------------------------------------------------------
-- 1. Notifications table
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  activity_log_id UUID REFERENCES public.activity_logs(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
    type IN ('welcome', 'security', 'invitation', 'organization', 'lead')
  ),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT notifications_user_activity_unique
    UNIQUE (user_id, activity_log_id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own notifications"
  ON public.notifications;

CREATE POLICY "Users can view their own notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can update their own notifications"
  ON public.notifications;

CREATE POLICY "Users can update their own notifications"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.notifications FROM anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;


-- ------------------------------------------------------------
-- 2. Create a welcome notification for newly created accounts
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.notify_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    message
  )
  VALUES (
    NEW.id,
    'welcome',
    'Welcome to TenantGuard',
    'Your account is ready. Create or join an organization to get started.'
  );

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_auth_user_created_notification
  ON auth.users;

CREATE TRIGGER on_auth_user_created_notification
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.notify_new_auth_user();


-- ------------------------------------------------------------
-- 3. Notify users about password and email changes
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.notify_auth_security_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF OLD.encrypted_password IS DISTINCT FROM NEW.encrypted_password
     AND OLD.encrypted_password IS NOT NULL
     AND NEW.encrypted_password IS NOT NULL
  THEN
    INSERT INTO public.notifications (
      user_id,
      type,
      title,
      message,
      metadata
    )
    VALUES (
      NEW.id,
      'security',
      'Password changed',
      'Your TenantGuard account password was changed. If you did not make this change, secure your account.',
      jsonb_build_object('event', 'password_changed')
    );
  END IF;

  IF OLD.email IS DISTINCT FROM NEW.email THEN
    INSERT INTO public.notifications (
      user_id,
      type,
      title,
      message,
      metadata
    )
    VALUES (
      NEW.id,
      'security',
      'Email address changed',
      'Your TenantGuard account email address was changed. If you did not make this change, secure your account.',
      jsonb_build_object(
        'event', 'email_changed',
        'previous_email', OLD.email,
        'new_email', NEW.email
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_auth_user_security_change
  ON auth.users;

CREATE TRIGGER on_auth_user_security_change
AFTER UPDATE OF encrypted_password, email ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.notify_auth_security_changes();


-- ------------------------------------------------------------
-- 4. Fan out organization and lead activity into notifications
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_notifications_from_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _invitation public.invitations%ROWTYPE;
  _recipient_id UUID;
  _email TEXT;
  _role TEXT;
  _name TEXT;
  _old_status TEXT;
  _new_status TEXT;
  _user_id UUID;
BEGIN
  -- Only activity events that should notify a user are handled here.

  CASE NEW.action

    -- --------------------------------------------------------
    -- Invitation email successfully sent:
    -- notify only if the invitee already has an auth account.
    -- --------------------------------------------------------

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
            'You have been invited to join an organization as a '
              || _invitation.role::TEXT
              || '. Open this notification to review and accept the invitation.',
            'invitation',
            _invitation.id,
            jsonb_build_object(
              'email', _invitation.email,
              'role', _invitation.role::TEXT
            )
          )
          ON CONFLICT (user_id, activity_log_id) DO NOTHING;
        END IF;
      END IF;


    -- --------------------------------------------------------
    -- Invitation accepted:
    -- notify the administrator who sent the invitation.
    -- --------------------------------------------------------

    WHEN 'invitation_accepted' THEN

      SELECT *
      INTO _invitation
      FROM public.invitations
      WHERE id = NEW.entity_id;

      IF FOUND AND _invitation.invited_by IS NOT NULL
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
          _invitation.email || ' accepted your team invitation.',
          'invitation',
          _invitation.id,
          jsonb_build_object('email', _invitation.email)
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END IF;


    -- --------------------------------------------------------
    -- New member joined:
    -- notify the other organization administrators.
    -- --------------------------------------------------------

    WHEN 'member_joined' THEN

      _user_id := NULLIF(NEW.metadata ->> 'user_id', '')::UUID;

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
          'A new member has joined your organization.',
          'organization_member',
          NEW.entity_id,
          NEW.metadata
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    -- --------------------------------------------------------
    -- Member role changed:
    -- notify the affected member.
    -- --------------------------------------------------------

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
          'Your organization role was changed to '
            || COALESCE(NEW.metadata ->> 'new_role', 'a new role')
            || '.',
          'organization_member',
          NEW.entity_id,
          NEW.metadata
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END IF;


    -- --------------------------------------------------------
    -- Member removed:
    -- notify the remaining administrators.
    -- The removed member is not notified.
    -- --------------------------------------------------------

    WHEN 'member_removed' THEN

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
          'A member was removed from your organization.',
          'organization_member',
          NEW.entity_id,
          NEW.metadata
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    -- --------------------------------------------------------
    -- Lead created:
    -- notify the other organization administrators.
    -- --------------------------------------------------------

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
          _name || ' was added to your organization.',
          'lead',
          NEW.entity_id,
          NEW.metadata
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    -- --------------------------------------------------------
    -- Lead status changed:
    -- notify the other organization administrators.
    -- --------------------------------------------------------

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
          _name || ' changed from '
            || _old_status || ' to ' || _new_status || '.',
          'lead',
          NEW.entity_id,
          NEW.metadata
        )
        ON CONFLICT (user_id, activity_log_id) DO NOTHING;
      END LOOP;


    ELSE
      -- Other activity events remain audit-log entries only.
      NULL;

  END CASE;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS create_notifications_from_activity_trigger
  ON public.activity_logs;

CREATE TRIGGER create_notifications_from_activity_trigger
AFTER INSERT ON public.activity_logs
FOR EACH ROW
EXECUTE FUNCTION public.create_notifications_from_activity();


-- ------------------------------------------------------------
-- 5. Record successful invitation email delivery
-- ------------------------------------------------------------
-- Call this RPC from the invitation API only AFTER SMTP succeeds.
-- It creates an activity event that the notification trigger handles.

CREATE OR REPLACE FUNCTION public.record_invitation_email_sent(
  _invitation_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _invitation public.invitations%ROWTYPE;
  _actor_id UUID;
BEGIN
  _actor_id := auth.uid();

  IF _actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
  INTO _invitation
  FROM public.invitations
  WHERE id = _invitation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF NOT public.is_org_admin(_invitation.organization_id) THEN
    RAISE EXCEPTION 'Organization administrator permission required';
  END IF;

  IF _invitation.status::TEXT <> 'pending' THEN
    RAISE EXCEPTION 'Invitation is no longer pending';
  END IF;

  INSERT INTO public.activity_logs (
    organization_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  VALUES (
    _invitation.organization_id,
    _actor_id,
    'invitation_email_sent',
    'invitation',
    _invitation.id,
    jsonb_build_object(
      'email', _invitation.email,
      'role', _invitation.role::TEXT
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'invitation_id', _invitation.id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.record_invitation_email_sent(UUID)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.record_invitation_email_sent(UUID)
  TO authenticated;


-- ------------------------------------------------------------
-- 6. Accept an invitation from an authenticated notification
-- ------------------------------------------------------------
-- The existing token-based acceptance flow remains unchanged.
-- This RPC is for an already-authenticated, email-confirmed user.

CREATE OR REPLACE FUNCTION public.accept_org_invitation_by_id(
  _invitation_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _invitation public.invitations%ROWTYPE;
  _user_id UUID;
  _user_email TEXT;
  _email_confirmed_at TIMESTAMPTZ;
BEGIN
  _user_id := auth.uid();

  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT
    lower(u.email),
    u.email_confirmed_at
  INTO
    _user_email,
    _email_confirmed_at
  FROM auth.users AS u
  WHERE u.id = _user_id;

  IF _user_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated account email not found';
  END IF;

  IF _email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Confirm your email address before accepting an invitation';
  END IF;

  SELECT *
  INTO _invitation
  FROM public.invitations
  WHERE id = _invitation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF lower(_invitation.email) <> _user_email THEN
    RAISE EXCEPTION 'This invitation belongs to a different email address';
  END IF;

  IF _invitation.status::TEXT <> 'pending' THEN
    RAISE EXCEPTION 'This invitation is no longer pending';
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
    'success', TRUE,
    'organization_id', _invitation.organization_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.accept_org_invitation_by_id(UUID)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.accept_org_invitation_by_id(UUID)
  TO authenticated;


-- ------------------------------------------------------------
-- 7. Enable Realtime for notifications
-- ------------------------------------------------------------

DO $block$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime
      ADD TABLE public.notifications;
  END IF;
END;
$block$;
