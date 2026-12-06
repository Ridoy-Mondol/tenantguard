# Security Test Results

## Test Status

Database privilege verification: Completed locally.

Automated application-level API and RLS tests: Pending.

## Planned Test Scenarios

- User A cannot read Organization B's leads.
- User A cannot modify Organization B's leads.
- User A cannot delete Organization B's leads.
- Private notes cannot be accessed by unauthorized members.
- Organization members cannot access another organization's data.
- Non-admin users cannot perform admin-only operations.
- Unauthorized users cannot modify subscriptions.
- Anonymous users cannot access protected application data.

## Results


## Database Privilege Verification

### Test: DB-ACL-001

**Objective:** Verify that anonymous and authenticated application roles have only the required database privileges.

#### Before fix
- Broad table privileges observed on all nine application tables.
- TRUNCATE, REFERENCES and TRIGGER privileges were present.

#### Remediation
- Revoked excessive table and sequence privileges.
- Restricted default table and sequence privileges.
- Added explicit minimum table grants.
- Restricted profile updates to selected columns.

#### After fix — local verification

| Check | Result |
|---|---|
| Local database reset | PASS |
| Schema lint | PASS |
| Anonymous table privileges | PASS |
| Authenticated table privileges | PASS |
| Unnecessary TRUNCATE privileges | PASS |
| Unnecessary REFERENCES privileges | PASS |
| Unnecessary TRIGGER privileges | PASS |
| Profile column-level updates | PASS |
| Public default table privileges | PASS |
| Public default sequence privileges | PASS |
| Public function EXECUTE review | PENDING |
| Automated API/RLS tests | PENDING |

#### Evidence
- `screenshots/acl-before-fix.webp`
- `screenshots/acl-after-fix.webp`
- `screenshots/default-privileges.webp`
- `screenshots/schema-lint.webp`

**Environment:** Local Supabase database.
**Cloud deployment:** Not performed.
