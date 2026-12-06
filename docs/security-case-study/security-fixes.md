## Fix 002 — Restrict PostgreSQL Function Execution

**Status:** Applied and verified locally

### Changes

1. Revoked unnecessary EXECUTE permissions from PUBLIC and anon.
2. Revoked direct application execution of trigger functions.
3. Retained authenticated execution of is_org_member and is_org_admin for RLS policy evaluation.
4. Retained authenticated execution of change_org_member_role, with internal admin authorization checks.
5. Added an organization-row lock to serialize member role changes within the same organization.

### Verification

- Local database reset: PASS
- Migration application: PASS
- Supabase schema lint: PASS
- Function permission verification: PASS

### Remaining work

- Test admin and member authorization.
- Test last-admin protection.
- Test concurrent role changes.
- Verify existing RLS behavior.

**Environment:** Local Supabase database only.