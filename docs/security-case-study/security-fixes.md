# TenantGuard — Security Fixes and Remediation

This document records the database security changes made during the TenantGuard security review.

## Fix 001 — Restrict PostgreSQL Table Privileges

**Status:** Applied and verified.

### Problem

The initial PostgreSQL ACL inspection identified excessive table-level privileges assigned to `anon` and `authenticated` on the original nine application tables.

The grants included unnecessary operations such as TRUNCATE, REFERENCES, and TRIGGER.

### Changes

1. Revoked unnecessary table privileges from `anon` and `authenticated`.
2. Restricted default table and sequence privileges.
3. Added explicit minimum table grants for authenticated application access.
4. Kept invitation and Stripe webhook operations under server-side control.
5. Restricted profile updates to the permitted `full_name` and `avatar_url` columns.

### Verification

- Local database reset: PASS
- Migration application: PASS
- Supabase schema lint: PASS
- Anonymous and authenticated privilege checks: PASS
- TRUNCATE, REFERENCES, and TRIGGER privilege checks: PASS
- Profile column-level update verification: PASS
- Default table and sequence privilege checks: PASS

The related before-and-after ACL evidence is available in the `screenshots/` directory.

---

## Fix 002 — Restrict PostgreSQL Function Execution

**Status:** Applied and verified locally.

### Problem

The function permission review identified unnecessary EXECUTE privileges assigned to `PUBLIC`, `anon`, and application roles on public-schema functions, including trigger functions.

Trigger functions are intended to be invoked by their associated database triggers, not directly by application users.

### Changes

1. Revoked unnecessary EXECUTE permissions from `PUBLIC` and `anon`.
2. Revoked direct application execution of trigger functions.
3. Retained authenticated execution of `is_org_member` and `is_org_admin` for RLS policy evaluation.
4. Retained authenticated execution of `change_org_member_role`, with internal admin authorization checks.
5. Added an organization-row lock to serialize member role changes within the same organization.

### Authorization considerations

The remediation did not indiscriminately revoke every function permission.

The membership helper functions are required by relevant RLS policies. The role-management function also requires an authenticated execution path, while enforcing administrative authorization internally.

The intention was to remove unnecessary direct execution without breaking legitimate policy evaluation or authorized organization administration.

### Verification

- Local database reset: PASS
- Migration application: PASS
- Supabase schema lint: PASS
- Function permission verification: PASS

The permission review confirmed that the reviewed functions no longer had unnecessary EXECUTE access for `anon` or `PUBLIC`, while the required authenticated execution paths were retained.

---

## Subsequent Production Verification

After the local remediation and verification work, the application and security test cases were executed against the production deployment.

The user reports that the test cases passed with the same results and that no additional code or database changes were required.

This production verification is separate from the local migration and database permission checks described above.

## Security Design Principles

The remediation follows several database security principles:

- Apply least-privilege permissions.
- Do not rely on RLS as a substitute for PostgreSQL grants.
- Keep privileged operations server-side.
- Restrict direct execution of internal trigger functions.
- Preserve only the function permissions required by application policies and authorized workflows.
- Enforce authorization within privileged database functions.
- Use database-level locking where concurrent role changes need serialization.

## Related Documentation

- [Security Audit Log](security-audit.md)
- [Identified Vulnerabilities](vulnerabilities.md)
- [Test Results](test-results.md)
- [Database Architecture](architecture.md)