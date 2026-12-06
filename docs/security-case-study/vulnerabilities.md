## Finding 002 — Excessive PostgreSQL Function Execution Permissions

**Status:** Fixed and verified locally

### Description

The function permission audit identified unnecessary EXECUTE privileges on public PostgreSQL functions.

The `anon`, `authenticated` and `PUBLIC` roles had execution permissions on functions that did not require direct application access, including trigger functions.

### Risk

Excessive function execution permissions increase the exposed database surface and may allow unnecessary direct invocation of internal database operations.

### Evidence

- Function definitions inspected using `pg_get_functiondef()`.
- Function execution ACLs inspected using `aclexplode()`.
- Trigger associations inspected using `pg_trigger`.

### Affected functions

- change_org_member_role
- handle_auth_user
- handle_new_organization
- is_org_admin
- is_org_member
- prevent_org_creator_change
- prevent_tenant_scope_change
- set_updated_at

### Remediation

Unnecessary EXECUTE permissions were revoked from application roles.

Only authenticated users retain execution access to the membership helper functions and the role-management function. The trigger functions are no longer directly executable by application roles.

### Verification

- Migration applied successfully.
- Supabase database lint passed.
- Function ACL verification passed.
- No EXECUTE privileges remain for anon or PUBLIC on the reviewed functions.

**Environment:** Local Supabase database.

**Remaining tests:** Authorization behavior and concurrent role changes.