# TenantGuard — Security Audit Log

## Audit Overview

This document records the database security review, identified permission issues, remediation, and subsequent verification for TenantGuard.

The initial audit focused on the original nine application tables. The application later added the `notifications` table. The original audit scope should not be interpreted as a claim that every later table was part of the initial review.

## Audit 001 — Initial Database Review

**Status:** Completed

### Checks performed

- Reviewed the initial application database schema.
- Verified Row Level Security (RLS) was enabled on the original nine application tables.
- Inspected existing RLS policies.
- Inspected PostgreSQL table-level permissions.
- Ran the Supabase database linter.

### Initial observations

1. RLS was enabled on the original nine application tables.
2. Invitations and Stripe webhook events did not have direct authenticated RLS policies because their privileged operations were intended to be handled server-side.
3. Organization-level access policies were present.
4. The initial PostgreSQL ACL inspection revealed broad table-level privileges assigned to application roles.
5. Database linting alone could not establish whether every authorization rule behaved correctly at runtime.

### Audit limitation

A passing database linter does not prove that tenant isolation or every authorization policy is correct. Runtime access behavior must also be verified.

---

## Audit Finding 002 — Excessive Database Table Privileges

**Status:** Remediated and verified locally; application and security test cases subsequently passed in production.

### Finding

The initial PostgreSQL ACL inspection revealed broad table-level privileges assigned to both `anon` and `authenticated` on the original nine application tables.

The observed privileges included:

- SELECT
- INSERT
- UPDATE
- DELETE
- TRUNCATE
- REFERENCES
- TRIGGER

### Potential impact

- Application roles had database capabilities beyond those required.
- PostgreSQL operations such as TRUNCATE are not restricted by row-level security.
- Server-managed tables had unnecessary direct privileges assigned to application roles.
- Excessive grants can increase the impact of future application or database security mistakes.

The ACL finding establishes a permissions misconfiguration. It does not, by itself, demonstrate that an attacker exploited the application.

### Affected tables in the initial audit

- `profiles`
- `organizations`
- `organization_members`
- `leads`
- `lead_notes`
- `invitations`
- `subscriptions`
- `activity_logs`
- `stripe_webhook_events`

### Evidence and investigation

The initial inspection used PostgreSQL's `aclexplode()` function to examine table ACL entries.

The inspection confirmed direct ACL entries for `anon` and `authenticated`.

A separate default-privileges inspection did not find broad default table or sequence grants for these roles in the public schema.

The exact origin of the initial table ACL entries was not conclusively identified.

### Remediation

The database permissions were tightened by:

1. Revoking unnecessary table privileges from `anon` and `authenticated`.
2. Restricting future default table and sequence privileges.
3. Granting only the required table privileges to authenticated application users.
4. Keeping invitation and Stripe webhook operations server-side.
5. Restricting profile updates to permitted columns.

### Local verification

The following checks passed:

| Check | Result |
|---|---|
| Local database reset | PASS |
| Updated migration application | PASS |
| Supabase schema lint | PASS |
| Anonymous table privileges | PASS |
| Authenticated table privileges | PASS |
| Unnecessary TRUNCATE privileges | PASS |
| Unnecessary REFERENCES privileges | PASS |
| Unnecessary TRIGGER privileges | PASS |
| Profile column-level update restrictions | PASS |
| Public default table privileges | PASS |
| Public default sequence privileges | PASS |

### Subsequent verification

The separate PostgreSQL function execution review was completed and is documented in [Security Fixes](security-fixes.md).

The user subsequently reports that the application and security test cases were executed against the production deployment and passed with the same results, without requiring additional changes.

### Scope and limitations

- The initial ACL evidence relates to the original nine-table audit scope.
- The later `notifications` table was added after that initial review.
- Local database verification and production application testing are distinct verification activities.
- Production test success does not establish that every possible authorization scenario has been exhaustively tested.

## Related Evidence

- `screenshots/acl-before-fix.webp`
- `screenshots/acl-after-fix.webp`
- `screenshots/default-privileges.webp`
- `screenshots/schema-lint.webp`

## Related Documentation

- [Database Architecture](architecture.md)
- [Identified Vulnerabilities](vulnerabilities.md)
- [Security Fixes](security-fixes.md)
- [Test Results](test-results.md)