SELECT
    p.proname AS function_name,
    CASE
        WHEN acl.grantee = 0 THEN 'PUBLIC'
        ELSE pg_get_userbyid(acl.grantee)
    END AS grantee,
    acl.privilege_type
FROM pg_proc p
JOIN pg_namespace n
    ON n.oid = p.pronamespace
CROSS JOIN LATERAL aclexplode(
    COALESCE(p.proacl, acldefault('f', p.proowner))
) AS acl
WHERE n.nspname = 'public'
  AND p.proname IN (
    'change_org_member_role',
    'handle_auth_user',
    'handle_new_organization',
    'is_org_admin',
    'is_org_member',
    'prevent_org_creator_change',
    'prevent_tenant_scope_change',
    'set_updated_at'
  )
ORDER BY p.proname, grantee;