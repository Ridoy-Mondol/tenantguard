SELECT
  event_type,
  status,
  attempts,
  last_error,
  processed_at
FROM public.stripe_webhook_events
ORDER BY created_at DESC
LIMIT 20;