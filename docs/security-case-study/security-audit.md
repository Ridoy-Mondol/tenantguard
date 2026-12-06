# Security Audit Log

## Audit 001 – Initial Database Review

Status: Completed

### Checks Performed

- Verified all 9 database tables.
- Verified RLS is enabled on all 9 tables.
- Inspected all existing RLS policies.
- Inspected PostgreSQL table permissions.
- Ran Supabase database linter.

### Initial Findings

1. RLS is enabled on all 9 tables.
2. Invitations and Stripe webhook events have no
   direct authenticated RLS policies.
3. Organization-level access policies are present.
4. Broad table privileges appeared in the initial
   permission audit and require further investigation.
5. Automated tenant-isolation tests have not yet run.

### Current Limitations

Passing the database linter does not prove that
all security policies are correct.

Actual access behavior must be verified with tests.


## Audit Finding 002 — Excessive Database Table Privileges

**Status:** Fixed and verified locally

### Finding

The initial PostgreSQL ACL inspection revealed that both
`anon` and `authenticated` had broad table-level privileges
on all nine application tables.

These included SELECT, INSERT, UPDATE, DELETE, TRUNCATE,
REFERENCES and TRIGGER.

### Impact

- Anonymous and authenticated roles had unnecessary
  database capabilities.
- TRUNCATE and other table-level operations are not
  restricted by PostgreSQL row-level security.
- Sensitive server-managed tables had unnecessary
  privileges assigned to application roles.
- Broad grants increase the potential impact of future
  application or database security mistakes.

### Affected tables

- profiles
- organizations
- organization_members
- leads
- lead_notes
- invitations
- subscriptions
- activity_logs
- stripe_webhook_events

### Evidence

The initial ACL inspection used PostgreSQL's
`aclexplode()` function to inspect table ACL entries.

The results confirmed direct ACL entries for `anon`
and `authenticated`.

The initial ACL inspection confirmed direct ACL entries
for `anon` and `authenticated`.

A separate default-privileges inspection found no broad
default table or sequence grants for these roles in the
public schema.

The exact origin of the initial table ACL entries has
not been conclusively identified.

### Remediation

The migration was updated to:

1. Revoke unnecessary privileges from anon and authenticated.
2. Restrict future default table and sequence privileges.
3. Grant only the required privileges to authenticated.
4. Keep invitation and Stripe webhook operations server-side.
5. Restrict profile updates to permitted columns.


### Verification results

**Status:** Fixed and verified locally

#### Database reset and validation
- Local database reset: PASS
- Updated migration applied: PASS
- Supabase schema lint: PASS
- No schema errors found.

#### Application-role privileges
- `anon` has no table-level privileges on the nine application tables.
- `authenticated` has only the intended table-level privileges.
- Neither role has TRUNCATE, REFERENCES or TRIGGER privileges.
- Invitations and Stripe webhook events have no direct table privileges for application roles.
- Profile updates are restricted to `full_name` and `avatar_url`.

#### Default privileges
- No broad default table privileges for anon or authenticated in public.
- No broad default sequence privileges for anon or authenticated in public.
- Default function EXECUTE privileges remain present and require a separate review.
- Supabase storage-schema privileges were observed but were outside this finding's scope.

#### Remaining verification
- Automated Supabase API and RLS tests: Pending
- Public function EXECUTE privilege review: Pending
- Cloud database verification: Not performed

**Environment:** Local Supabase database only.

### Important limitation

The excessive ACL entries establish a database
permissions misconfiguration. They do not, by themselves,
prove that an attacker successfully exploited the application
through the Supabase API.
