
-- =========================================================
-- TenantGuard: Atomic Stripe subscription synchronization
-- and organization activity logging.
--
-- Existing activity triggers and notifications are untouched.
-- Stripe activity is recorded only in activity_logs.
-- =========================================================


-- 1. Deduplicate activity records by Stripe event ID.
CREATE UNIQUE INDEX IF NOT EXISTS
  idx_activity_logs_subscription_stripe_event
ON public.activity_logs (
  (metadata ->> 'stripe_event_id')
)
WHERE
  entity_type = 'subscription'
  AND metadata ? 'stripe_event_id';


-- 2. Atomically synchronize subscription state and activity.
CREATE OR REPLACE FUNCTION public.sync_stripe_subscription_and_activity(
  _organization_id UUID,
  _subscription_data JSONB,
  _event_id TEXT,
  _event_type TEXT,
  _invoice_id TEXT DEFAULT NULL,
  _invoice_billing_reason TEXT DEFAULT NULL,
  _amount_due BIGINT DEFAULT NULL,
  _invoice_currency TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _subscription_row_id UUID;

  _previous_plan TEXT;
  _previous_status TEXT;
  _previous_cancel_at_period_end BOOLEAN;

  _new_plan TEXT;
  _new_status TEXT;
  _new_cancel_at_period_end BOOLEAN;

  _current_period_start TIMESTAMPTZ;
  _current_period_end TIMESTAMPTZ;
  _ended_at TIMESTAMPTZ;

  _activity_action TEXT;
  _activity_metadata JSONB;

  _has_matching_failed_invoice BOOLEAN := FALSE;
  _has_matching_recovery BOOLEAN := FALSE;

  _allowed_actions TEXT[] := ARRAY[
    'subscription_activated',
    'subscription_downgrade_scheduled',
    'subscription_cancellation_scheduled',
    'subscription_cancellation_reversed',
    'subscription_canceled',
    'subscription_renewed',
    'subscription_payment_failed',
    'subscription_payment_recovered'
  ];
BEGIN
  -- Validate required arguments.
  IF _organization_id IS NULL THEN
    RAISE EXCEPTION 'Organization ID is required.';
  END IF;

  IF _subscription_data IS NULL
     OR jsonb_typeof(_subscription_data) <> 'object' THEN
    RAISE EXCEPTION 'Subscription data must be a JSON object.';
  END IF;

  IF _event_id IS NULL OR btrim(_event_id) = '' THEN
    RAISE EXCEPTION 'Stripe event ID is required.';
  END IF;

  IF _event_type IS NULL OR btrim(_event_type) = '' THEN
    RAISE EXCEPTION 'Stripe event type is required.';
  END IF;

  IF COALESCE(_subscription_data ->> 'stripe_customer_id', '') = ''
     OR COALESCE(_subscription_data ->> 'stripe_subscription_id', '') = '' THEN
    RAISE EXCEPTION 'Stripe customer and subscription IDs are required.';
  END IF;

  -- Serialize subscription synchronization for this organization.
  PERFORM 1
  FROM public.organizations
  WHERE id = _organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization does not exist.';
  END IF;

  -- Read the previous state after acquiring the organization lock.
  SELECT
    id,
    plan::TEXT,
    status,
    cancel_at_period_end
  INTO
    _subscription_row_id,
    _previous_plan,
    _previous_status,
    _previous_cancel_at_period_end
  FROM public.subscriptions
  WHERE organization_id = _organization_id
  FOR UPDATE;

  -- Derive the incoming state.
  _new_plan := _subscription_data ->> 'plan';
  _new_status := _subscription_data ->> 'status';

  _new_cancel_at_period_end :=
    COALESCE(
      (_subscription_data ->> 'cancel_at_period_end')::BOOLEAN,
      FALSE
    );

  _current_period_start :=
    NULLIF(_subscription_data ->> 'current_period_start', '')::TIMESTAMPTZ;

  _current_period_end :=
    NULLIF(_subscription_data ->> 'current_period_end', '')::TIMESTAMPTZ;

  _ended_at :=
    NULLIF(_subscription_data ->> 'ended_at', '')::TIMESTAMPTZ;

  IF _new_plan NOT IN ('free', 'pro') THEN
    RAISE EXCEPTION 'Unsupported subscription plan.';
  END IF;

  IF _new_status IS NULL OR btrim(_new_status) = '' THEN
    RAISE EXCEPTION 'Subscription status is required.';
  END IF;

  -- Insert or update the subscription in this transaction.
  INSERT INTO public.subscriptions (
    organization_id,
    stripe_customer_id,
    stripe_subscription_id,
    stripe_price_id,
    plan,
    status,
    currency,
    billing_interval,
    current_period_start,
    current_period_end,
    trial_start,
    trial_end,
    cancel_at_period_end,
    canceled_at,
    ended_at,
    updated_at
  )
  VALUES (
    _organization_id,
    _subscription_data ->> 'stripe_customer_id',
    _subscription_data ->> 'stripe_subscription_id',
    NULLIF(_subscription_data ->> 'stripe_price_id', ''),
    _new_plan::public.subscription_plan,
    _new_status,
    NULLIF(_subscription_data ->> 'currency', ''),
    NULLIF(_subscription_data ->> 'billing_interval', ''),
    _current_period_start,
    _current_period_end,
    NULLIF(_subscription_data ->> 'trial_start', '')::TIMESTAMPTZ,
    NULLIF(_subscription_data ->> 'trial_end', '')::TIMESTAMPTZ,
    _new_cancel_at_period_end,
    NULLIF(_subscription_data ->> 'canceled_at', '')::TIMESTAMPTZ,
    _ended_at,
    NOW()
  )
  ON CONFLICT (organization_id)
  DO UPDATE SET
    stripe_customer_id = EXCLUDED.stripe_customer_id,
    stripe_subscription_id = EXCLUDED.stripe_subscription_id,
    stripe_price_id = EXCLUDED.stripe_price_id,
    plan = EXCLUDED.plan,
    status = EXCLUDED.status,
    currency = EXCLUDED.currency,
    billing_interval = EXCLUDED.billing_interval,
    current_period_start = EXCLUDED.current_period_start,
    current_period_end = EXCLUDED.current_period_end,
    trial_start = EXCLUDED.trial_start,
    trial_end = EXCLUDED.trial_end,
    cancel_at_period_end = EXCLUDED.cancel_at_period_end,
    canceled_at = EXCLUDED.canceled_at,
    ended_at = EXCLUDED.ended_at,
    updated_at = NOW()
  RETURNING id INTO _subscription_row_id;

  -- Common activity metadata.
  _activity_metadata := jsonb_build_object(
    'plan', _new_plan,
    'status', _new_status,
    'currency', _subscription_data ->> 'currency',
    'billing_interval', _subscription_data ->> 'billing_interval',
    'current_period_start', _current_period_start,
    'current_period_end', _current_period_end,
    'cancel_at_period_end', _new_cancel_at_period_end,
    'canceled_at', NULLIF(_subscription_data ->> 'canceled_at', ''),
    'ended_at', _ended_at,
    'stripe_event_id', _event_id,
    'stripe_event_type', _event_type
  );

  -- -------------------------------------------------------
  -- Subscription lifecycle transitions.
  -- -------------------------------------------------------

  IF _new_plan = 'pro'
     AND _previous_plan IS DISTINCT FROM 'pro' THEN

    _activity_action := 'subscription_activated';

  ELSIF _new_status = 'canceled'
        AND _previous_status IS DISTINCT FROM 'canceled' THEN

    _activity_action := 'subscription_canceled';

    IF _ended_at IS NOT NULL THEN
      _activity_metadata :=
        _activity_metadata ||
        jsonb_build_object(
          'display_date',
          to_char(
            _ended_at AT TIME ZONE 'UTC',
            'Mon FMDD, YYYY'
          )
        );
    END IF;

  ELSIF _new_cancel_at_period_end
        AND NOT COALESCE(_previous_cancel_at_period_end, FALSE)
        AND _new_status <> 'canceled' THEN

    _activity_action := 'subscription_cancellation_scheduled';

    IF _current_period_end IS NOT NULL THEN
      _activity_metadata :=
        _activity_metadata ||
        jsonb_build_object(
          'display_date',
          to_char(
            _current_period_end AT TIME ZONE 'UTC',
            'Mon FMDD, YYYY'
          )
        );
    END IF;

  ELSIF COALESCE(_previous_cancel_at_period_end, FALSE)
        AND NOT _new_cancel_at_period_end
        AND _new_status <> 'canceled' THEN

    _activity_action := 'subscription_cancellation_reversed';

  END IF;

  -- Lifecycle transitions take precedence for subscription events.
  IF _activity_action IS NOT NULL THEN

    INSERT INTO public.activity_logs (
      organization_id,
      actor_id,
      action,
      entity_type,
      entity_id,
      metadata
    )
    VALUES (
      _organization_id,
      NULL,
      _activity_action,
      'subscription',
      _subscription_row_id,
      _activity_metadata
    )
    ON CONFLICT DO NOTHING;

    RETURN _subscription_row_id;
  END IF;

  -- -------------------------------------------------------
  -- Invoice payment events.
  -- -------------------------------------------------------

  IF _event_type = 'invoice.payment_failed' THEN

    _activity_action := 'subscription_payment_failed';

    _activity_metadata :=
      _activity_metadata ||
      jsonb_build_object(
        'invoice_id', _invoice_id,
        'amount_due', _amount_due,
        'invoice_currency', _invoice_currency,
        'billing_reason', _invoice_billing_reason
      );

  ELSIF _event_type = 'invoice.payment_succeeded' THEN

    -- Initial subscription payment is represented by activation.
    IF _invoice_billing_reason = 'subscription_create' THEN
      RETURN _subscription_row_id;
    END IF;

    -- A recovery must match the exact invoice that failed.
    IF _invoice_id IS NOT NULL THEN

      SELECT EXISTS (
        SELECT 1
        FROM public.activity_logs
        WHERE organization_id = _organization_id
          AND entity_type = 'subscription'
          AND entity_id = _subscription_row_id
          AND action = 'subscription_payment_failed'
          AND metadata ->> 'invoice_id' = _invoice_id
      )
      INTO _has_matching_failed_invoice;

      SELECT EXISTS (
        SELECT 1
        FROM public.activity_logs
        WHERE organization_id = _organization_id
          AND entity_type = 'subscription'
          AND entity_id = _subscription_row_id
          AND action = 'subscription_payment_recovered'
          AND metadata ->> 'invoice_id' = _invoice_id
      )
      INTO _has_matching_recovery;

    END IF;

    IF _has_matching_failed_invoice
       AND NOT _has_matching_recovery THEN

      _activity_action := 'subscription_payment_recovered';

    ELSIF _invoice_billing_reason = 'subscription_cycle' THEN

      _activity_action := 'subscription_renewed';

    ELSE

      RETURN _subscription_row_id;

    END IF;

    _activity_metadata :=
      _activity_metadata ||
      jsonb_build_object(
        'invoice_id', _invoice_id,
        'amount_due', _amount_due,
        'invoice_currency', _invoice_currency,
        'billing_reason', _invoice_billing_reason
      );

    IF _current_period_end IS NOT NULL THEN
      _activity_metadata :=
        _activity_metadata ||
        jsonb_build_object(
          'display_date',
          to_char(
            _current_period_end AT TIME ZONE 'UTC',
            'Mon FMDD, YYYY'
          )
        );
    END IF;

  ELSE

    -- Other Stripe events update subscription state without
    -- generating activity unless they caused a lifecycle transition.
    RETURN _subscription_row_id;

  END IF;

  -- Validate the activity action.
  IF NOT (_activity_action = ANY(_allowed_actions)) THEN
    RAISE EXCEPTION 'Unsupported subscription activity action: %',
      _activity_action;
  END IF;

  -- System-generated activity: actor_id is NULL.
  INSERT INTO public.activity_logs (
    organization_id,
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  VALUES (
    _organization_id,
    NULL,
    _activity_action,
    'subscription',
    _subscription_row_id,
    _activity_metadata
  )
  ON CONFLICT DO NOTHING;

  RETURN _subscription_row_id;
END;
$$;


-- 3. Restrict execution to the server-side service role.
REVOKE ALL ON FUNCTION
  public.sync_stripe_subscription_and_activity(
    UUID,
    JSONB,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    BIGINT,
    TEXT
  )
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.sync_stripe_subscription_and_activity(
    UUID,
    JSONB,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    BIGINT,
    TEXT
  )
TO service_role;
