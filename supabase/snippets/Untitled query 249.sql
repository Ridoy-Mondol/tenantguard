SELECT
  event_id,
  event_type,
  status,
  attempts,
  created_at,
  processed_at,
  payload -> 'data' -> 'object' ->> 'id' AS stripe_object_id,
  payload -> 'data' -> 'object' ->> 'cancel_at_period_end'
    AS event_cancel_at_period_end,
  payload -> 'data' -> 'object' ->> 'canceled_at'
    AS event_canceled_at
FROM public.stripe_webhook_events
WHERE payload -> 'data' -> 'object' ->> 'id' =
  'sub_1UqGxpRpEqhY2wS4uuObuv53'
ORDER BY created_at ASC;