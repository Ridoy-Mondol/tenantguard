# TenantGuard — Security and Application Test Results

## 1. Test Summary

TenantGuard was verified through automated route tests, local database security checks, and manual application and security testing against the production deployment.

Stripe subscription and webhook behavior was tested separately in the TenantGuard sandbox environment in Stripe.

| Test category | Result |
|---|---|
| Automated application route tests | 16 passed |
| Local database privilege verification | PASS |
| Local PostgreSQL function permission verification | PASS |
| Local Supabase schema lint | PASS |
| Manual production application and security test cases | Passed |
| Stripe billing scenarios | 12 passed in Stripe Sandbox |
| Additional webhook-hardening scenarios | 5 passed in Stripe Sandbox |

## 2. Automated Application Tests

**Framework:** Vitest

**Test file:** `src/test/app-routing.test.tsx`

The automated suite checks that 16 expected Next.js App Router route files exist.

### Result

| Metric | Result |
|---|---:|
| Test files | 1 passed |
| Tests | 16 passed |
| Tests failed | 0 |

**Command:**

```powershell
npm test
```

**Result:** 16 tests passed.

### Coverage limitation

These tests verify route-file existence. They do not perform functional UI testing, authentication testing, database integration testing, RLS policy testing, or automated tenant-isolation testing.

## 3. Database Privilege Verification

The database permission review verified that application roles had only the intended privileges.

### DB-ACL-001 — Table Privilege Verification

**Objective:** Verify that anonymous and authenticated application roles have appropriate database privileges.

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

### Evidence

- `screenshots/acl-before-fix.webp`
- `screenshots/acl-after-fix.webp`
- `screenshots/default-privileges.webp`
- `screenshots/schema-lint.webp`

**Environment:** Local Supabase database.

## 4. PostgreSQL Function Permission Verification

The function permission review checked the execution privileges of public-schema functions.

The remediation:

- Removed unnecessary execution permissions from `PUBLIC` and `anon`.
- Prevented direct application execution of trigger functions.
- Retained authenticated execution of required RLS helper functions.
- Retained the authorized role-management function with internal admin checks.

### Result

| Check | Result |
|---|---|
| Function permission migration | PASS |
| Supabase schema lint | PASS |
| Function permission verification | PASS |

**Environment:** Local Supabase database.

## 5. Production Application and Security Testing

After the local implementation and security verification, the application and security test cases were executed against the production deployment.

**Reported result:** All executed test cases passed with the same results as the previous verification. No additional changes were required.

This records the production verification separately from the automated Vitest suite.

The 16 route tests should not be interpreted as automated coverage of these production scenarios.

## 6. Stripe Billing Tests

Stripe billing was verified in the TenantGuard sandbox environment in Stripe.

### Billing scenarios

**Result: 12/12 passed**

The documented scenarios covered:

- Pro subscription upgrade.
- Scheduled cancellation.
- Reversing scheduled cancellation.
- Failed recurring payment.
- Payment recovery.
- Immediate cancellation.
- Duplicate subscription prevention.
- Customer Portal access.
- Member read-only billing access.
- Organization isolation.
- Webhook idempotency replay.
- Subscription state persistence and refresh.

### Additional webhook-hardening scenarios

**Result: 5/5 passed**

The additional scenarios covered:

- Normal webhook event processing.
- Duplicate event delivery.
- Concurrent event claims.
- Recovery of failed events.
- Recovery of stale processing claims after the lease period.

The concurrency, failure-recovery, and stale-claim scenarios were controlled database-level claim-function tests. They were not simultaneous end-to-end HTTP load tests.

### Stripe environment limitation

These billing scenarios were tested using Stripe Sandbox (TenantGuard sandbox). They demonstrate sandbox subscription and webhook behavior, not live payment processing or live customer transactions.

## 7. Overall Result

The documented verification demonstrates:

- The application route structure is covered by passing automated tests.
- Database table privileges were reviewed and hardened.
- PostgreSQL function execution permissions were reviewed and hardened.
- The Supabase schema linter passed.
- Application and security test cases were subsequently executed against production and passed, as reported.
- Stripe billing and webhook-hardening scenarios passed in test mode.

## 8. Test Scope and Limitations

The following distinctions are important:

- Automated route tests are not automated security tests.
- Local database permission checks are separate from production application testing.
- Production test results describe the test cases actually executed, not every theoretically possible attack or authorization path.
- Stripe test-mode success does not establish that live-mode payments have been enabled.

