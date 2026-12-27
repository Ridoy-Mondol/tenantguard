# TenantGuard — Security Vulnerability Findings

## Overview

The TenantGuard database security review identified two PostgreSQL permission issues:

1. Excessive table-level privileges assigned to application roles.
2. Unnecessary function execution permissions assigned to public database roles.

Both findings were addressed through database permission hardening and locally verified.

The application and security test cases were subsequently executed against the production deployment and passed, as reported.

---

## Finding 001 — Excessive PostgreSQL Table Privileges

**Category:** Database Access Control  
**Severity:** High-risk misconfiguration  
**Status:** Remediated and locally verified

### Description

The initial PostgreSQL ACL inspection revealed that both `anon` and `authenticated` had broad table-level privileges on the original nine application tables.

The observed privileges included:

- SELECT
- INSERT
- UPDATE
- DELETE
- TRUNCATE
- REFERENCES
- TRIGGER

These grants exceeded the intended permissions for the application's database roles.

### Potential Impact

- Application roles had unnecessary database capabilities.
- TRUNCATE and other table-level operations are not restricted by PostgreSQL RLS.
- Server-managed tables had unnecessary direct privileges assigned to application roles.
- Excessive permissions could increase the impact of future application or database security mistakes.

The finding demonstrates a database permissions misconfiguration. It does not establish that unauthorized users successfully exploited the application.

### Affected Tables

The original audit identified the issue on:

- `profiles`
- `organizations`
- `organization_members`
- `leads`
- `lead_notes`
- `invitations`
- `subscriptions`
- `activity_logs`
- `stripe_webhook_events`

### Investigation

The ACL inspection used PostgreSQL's `aclexplode()` function to examine table-level access control entries.

The inspection confirmed direct ACL entries for `anon` and `authenticated`.

A separate default-privileges inspection did not identify broad default table or sequence grants for these roles in the public schema.

The exact origin of the initial table ACL entries was not conclusively identified.

### Remediation

The database permissions were updated to:

1. Revoke unnecessary table privileges from `anon` and `authenticated`.
2. Restrict future default table and sequence privileges.
3. Grant only the required table privileges to authenticated users.
4. Keep invitation and Stripe webhook operations server-side.
5. Restrict profile updates to the permitted `full_name` and `avatar_url` columns.

### Verification

| Verification | Result |
|---|---|
| Local database reset | PASS |
| Migration application | PASS |
| Supabase schema lint | PASS |
| Anonymous table privileges | PASS |
| Authenticated table privileges | PASS |
| TRUNCATE privilege removal | PASS |
| REFERENCES privilege removal | PASS |
| TRIGGER privilege removal | PASS |
| Profile column-level update restrictions | PASS |
| Default table privileges | PASS |
| Default sequence privileges | PASS |

**Evidence:**
- `screenshots/acl-before-fix.webp`
- `screenshots/acl-after-fix.webp`
- `screenshots/default-privileges.webp`
- `screenshots/schema-lint.webp`

---

## Finding 002 — Excessive PostgreSQL Function Execution Permissions

**Category:** Database Function Access Control  
**Severity:** High-risk misconfiguration  
**Status:** Remediated and locally verified

### Description

The function permission review identified unnecessary EXECUTE privileges assigned to `PUBLIC`, `anon`, and application roles on public-schema functions.

The reviewed functions included internal trigger functions and authorization-related functions.

Trigger functions are designed to execute through their associated database triggers. They should not be directly executable by application users without a specific authorization requirement.

### Affected Functions

The review covered:

- `change_org_member_role`
- `handle_auth_user`
- `handle_new_organization`
- `is_org_admin`
- `is_org_member`
- `prevent_org_creator_change`
- `prevent_tenant_scope_change`
- `set_updated_at`

### Potential Impact

- Unnecessary direct function execution expanded the available database operations.
- Trigger functions could be exposed to direct invocation outside their intended trigger context.
- Excessive function permissions increased the potential impact of authorization mistakes.

The permission finding does not, by itself, prove successful exploitation.

### Investigation

The review used PostgreSQL function definitions, ACL inspection, and trigger metadata.

Relevant database inspection included:

- `pg_get_functiondef()`
- `aclexplode()`
- `pg_trigger`

These checks helped distinguish functions intended for direct application use from internal trigger functions.

### Remediation

The function permissions were hardened by:

1. Revoking unnecessary EXECUTE privileges from `PUBLIC` and `anon`.
2. Revoking direct application execution of trigger functions.
3. Retaining authenticated execution of `is_org_member` and `is_org_admin` for RLS policy evaluation.
4. Retaining authenticated execution of `change_org_member_role`, with internal admin authorization checks.
5. Adding an organization-row lock to serialize member role changes within the same organization.

The remediation preserved the function execution paths required by the application while removing unnecessary direct execution permissions.

### Verification

| Verification | Result |
|---|---|
| Local database reset | PASS |
| Migration application | PASS |
| Supabase schema lint | PASS |
| Function permission verification | PASS |
| Unnecessary `anon` execution permissions | Removed |
| Unnecessary `PUBLIC` execution permissions | Removed |

---

## Production Verification

After the local security remediation, the application and security test cases were executed against the production deployment.

The reported results were successful, with no additional changes required.

This production verification is separate from the local PostgreSQL ACL and function permission checks.

## Security Scope and Limitations

- The original table ACL findings relate to the nine tables included in the initial audit.
- The later `notifications` table was added after that initial audit.
- Database linting and permission verification do not independently prove every possible RLS authorization scenario.
- The repository's automated Vitest suite checks application route-file existence; it is not an automated tenant-isolation test suite.
- No successful external exploitation is claimed.

## Related Documentation

- [Database Architecture](architecture.md)
- [Security Audit Log](security-audit.md)
- [Security Fixes](security-fixes.md)
- [Test Results](test-results.md)
- [Stripe Subscription Integration](stripe-subscriptions.md)