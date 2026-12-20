-- Store the public URL of each organization's logo.
ALTER TABLE public.organizations
ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Public bucket: logos can be displayed without an authenticated download.
-- Upload and delete operations are still restricted by RLS.
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'organization-logos',
  'organization-logos',
  TRUE,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id)
DO UPDATE SET
  public = TRUE,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

-- Only organization admins can upload logos.
-- Object path format: <organization-uuid>/<unique-filename>
DROP POLICY IF EXISTS "Organization admins can upload logos"
ON storage.objects;

CREATE POLICY "Organization admins can upload logos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'organization-logos'
  AND CASE
    WHEN (storage.foldername(name))[1] ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN public.is_org_admin(
      ((storage.foldername(name))[1])::UUID
    )
    ELSE FALSE
  END
);

-- Only organization admins can delete logos.
DROP POLICY IF EXISTS "Organization admins can delete logos"
ON storage.objects;

CREATE POLICY "Organization admins can delete logos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'organization-logos'
  AND CASE
    WHEN (storage.foldername(name))[1] ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN public.is_org_admin(
      ((storage.foldername(name))[1])::UUID
    )
    ELSE FALSE
  END
);