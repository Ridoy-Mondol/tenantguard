SELECT
  plan,
  status,
  cancel_at_period_end,
  current_period_end,
  canceled_at,
  ended_at
FROM public.subscriptions
WHERE organization_id = 'e160e00f-cf5e-4284-90bf-ef4981b05ba8';