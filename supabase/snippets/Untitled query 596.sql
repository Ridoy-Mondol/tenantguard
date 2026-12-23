SELECT
  event_id,
  event_type,
  status,
  attempts,
  last_error,
  payload->'data'->'object'->>'id' AS stripe_object_id,
  payload->'data'->'object'->>'customer' AS stripe_customer_id,
  payload->'data'->'object'->'metadata'->>'organization_id'
    AS metadata_organization_id,
  created_at
FROM public.stripe_webhook_events
ORDER BY created_at DESC
LIMIT 30;