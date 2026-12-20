SELECT
  id,
  user_id,
  organization_id,
  type,
  title,
  message,
  read_at,
  created_at
FROM public.notifications
ORDER BY created_at DESC
LIMIT 50;