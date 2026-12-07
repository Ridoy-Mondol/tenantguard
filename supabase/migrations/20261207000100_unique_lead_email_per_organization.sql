-- Prevent duplicate lead emails within the same organization.
-- Email comparison is case-insensitive and ignores surrounding spaces.

CREATE UNIQUE INDEX leads_org_email_unique
ON public.leads (
  organization_id,
  LOWER(BTRIM(email))
)
WHERE email IS NOT NULL
  AND BTRIM(email) <> '';