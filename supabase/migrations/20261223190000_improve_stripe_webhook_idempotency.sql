-- =========================================================
-- TENANTGUARD - RELIABLE STRIPE WEBHOOK EVENT CLAIMING
-- =========================================================

-- Track the current processing lease and its owner.
ALTER TABLE public.stripe_webhook_events
ADD COLUMN processing_started_at TIMESTAMPTZ,
ADD COLUMN claim_token UUID;

-- Atomically claim an event.
--
-- Returns:
--   claimed   - this request owns the event
--   processed - the event was already successfully processed
--   busy      - another request currently owns the event
--
-- A processing lease expires after five minutes. An abandoned
-- event can then be claimed by a later Stripe retry.

CREATE OR REPLACE FUNCTION public.claim_stripe_webhook_event(
  _event_id TEXT,
  _event_type TEXT,
  _payload JSONB,
  _claim_token UUID
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _current_status public.webhook_status;
BEGIN
  INSERT INTO public.stripe_webhook_events (
    event_id,
    event_type,
    payload,
    status,
    attempts
  )
  VALUES (
    _event_id,
    _event_type,
    _payload,
    'pending',
    0
  )
  ON CONFLICT (event_id) DO NOTHING;

  UPDATE public.stripe_webhook_events
  SET
    status = 'processing',
    attempts = attempts + 1,
    payload = _payload,
    processing_started_at = clock_timestamp(),
    claim_token = _claim_token,
    last_error = NULL
  WHERE event_id = _event_id
    AND status <> 'processed'
    AND (
      status <> 'processing'
      OR processing_started_at IS NULL
      OR processing_started_at < clock_timestamp() - INTERVAL '5 minutes'
    );

  IF FOUND THEN
    RETURN 'claimed';
  END IF;

  SELECT status
  INTO _current_status
  FROM public.stripe_webhook_events
  WHERE event_id = _event_id;

  IF _current_status = 'processed' THEN
    RETURN 'processed';
  END IF;

  RETURN 'busy';
END;
$function$;

-- This function is only for trusted server-side webhook code.
REVOKE ALL ON FUNCTION public.claim_stripe_webhook_event(
  TEXT,
  TEXT,
  JSONB,
  UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_stripe_webhook_event(
  TEXT,
  TEXT,
  JSONB,
  UUID
) TO service_role;