SELECT event_id, status
FROM public.stripe_webhook_events
WHERE event_id LIKE 'tg_test_%';