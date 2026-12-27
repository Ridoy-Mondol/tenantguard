# Stripe Subscription Billing & Webhook Integration
### A production-minded Stripe subscription integration built with Next.js, TypeScript, and Supabase

**Checkout is only the beginning of a subscription integration. The real engineering challenge is keeping payment status, subscription access, customer records, and application data synchronized when payments succeed, fail, renew, or get canceled.**

This case study documents the Stripe subscription billing system I implemented for TenantGuard.

The integration covers the complete subscription lifecycle: customer creation, Checkout Sessions, subscription management, invoice history, webhook verification, subscription synchronization, duplicate-event protection, payment recovery, and organization-level billing authorization.

It was developed and extensively tested using the TenantGuard sandbox environment in Stripe.

<details>
</details>

## Project overview

| Detail | Implementation |
|---|---|
| Payment provider | Stripe |
| Integration type | Recurring subscription billing |
| Backend | Next.js App Router |
| Language | TypeScript |
| Database | Supabase PostgreSQL |
| Stripe integration | Stripe Node.js SDK |
| Checkout | Stripe Checkout |
| Subscription management | Stripe Customer Portal |
| Event handling | Stripe Webhooks |
| Webhook security | Signature verification |
| Idempotency | Database-backed event claiming |
| Subscription synchronization | Stripe API to Supabase |
| Pricing | $19 USD/month for Pro |
| Environment | Stripe Sandbox (TenantGuard sandbox) |

**Project scope:** Subscription billing and payment lifecycle integration for an existing multi-tenant SaaS application.

**Implementation status:** Completed and deployed. Subscription and webhook functionality was tested using the TenantGuard sandbox environment in Stripe. The application and its broader test cases were also verified against the production deployment. Live Stripe payment processing is not claimed.

---

# 1. The problem

A basic Stripe integration can be implemented by creating a Checkout Session and redirecting the customer to Stripe.

However, a real subscription-based SaaS application needs considerably more.

Consider what happens after a customer subscribes:

- Stripe creates a customer and subscription.
- The application needs to associate them with the correct organization.
- The subscription must appear in the application's billing interface.
- A recurring payment can succeed or fail.
- A customer can update their payment method.
- A subscription can be canceled immediately or scheduled to end later.
- A customer can reverse a scheduled cancellation.
- Stripe can deliver the same webhook more than once.
- Webhook events can arrive out of order.
- A server can fail while processing an event.
- The application must not grant subscription access to the wrong organization.

If the application only redirects to Checkout and assumes payment succeeded, it is not a complete subscription integration.

I built this integration to handle these scenarios through server-side Stripe operations, database synchronization, and reliable webhook processing.

# 2. Subscription plans and pricing

The application uses two subscription plans:

| Plan | Price | Billing cycle |
|---|---:|---|
| Free | $0 | No recurring payment |
| Pro | $19 USD | Monthly recurring subscription |

The Stripe Pro Price ID is configured through an environment variable rather than hardcoded into the application.

```env
STRIPE_PRO_MONTHLY_PRICE_ID=price_...
```

Stripe Checkout is configured in subscription mode, using the configured monthly Price ID.

The Stripe subscription integration is implemented and verified using Stripe Sandbox. Stripe may display localized currency information through its pricing features, but the configured base Price is $19 USD per month.

# 3. Integration architecture

The integration separates payment processing, application authorization, subscription persistence, and webhook processing.

```mermaid
flowchart TD
    A[Organization Admin] --> B[TenantGuard Billing Page]
    B --> C[Checkout API]
    C --> D[Authorization and Subscription Checks]
    D --> E[Stripe Customer]
    E --> F[Stripe Checkout Session]
    F --> G[Stripe Subscription]
    G --> H[Stripe Webhook]
    H --> I[Signature Verification]
    I --> J[Webhook Event Claim]
    J --> K[Retrieve Current Subscription]
    K --> L[Organization Mapping Validation]
    L --> M[Subscription Synchronization]
    M --> N[(Supabase PostgreSQL)]
    B --> O[Billing Overview API]
    O --> P[Stripe Subscription and Invoices]
    O --> N
    B --> Q[Customer Portal API]
    Q --> R[Stripe Customer Portal]
```

### Main components

| Component | Responsibility |
|---|---|
| Checkout API | Creates Stripe Checkout Sessions |
| Portal API | Creates Customer Portal sessions |
| Billing overview API | Retrieves and reconciles subscription information |
| Webhook API | Receives and verifies Stripe events |
| Subscription sync helper | Maps Stripe data to the correct organization |
| Webhook event table | Tracks event processing and retries |
| Event claim function | Protects against duplicate and concurrent processing |
| Stripe server client | Provides server-side access to Stripe |

Stripe is authoritative for payment and subscription status. Supabase stores the synchronized state used by the application.

# 4. Stripe Checkout integration

**Endpoint:** `POST /api/billing/checkout`

The Checkout implementation handles more than creating a session.

It performs server-side authorization, checks existing subscriptions, manages customer association, and creates a subscription-mode Checkout Session.

## Checkout workflow

1. The frontend sends an organization ID to the checkout endpoint.
2. The server validates the request.
3. The authenticated user must be an administrator of that organization.
4. The application retrieves the organization's existing subscription information.
5. If a saved Stripe subscription exists, its current status is checked.
6. If a Stripe customer exists, the application retrieves that customer.
7. The application checks the customer's subscriptions for existing blocking subscriptions.
8. If a blocking subscription exists, Checkout is rejected.
9. If the organization does not have a Stripe customer, one is created.
10. The customer is associated with the organization.
11. A Stripe Checkout Session is created in subscription mode.
12. The session uses the configured Pro monthly Price ID.
13. Organization metadata is attached to the Checkout Session and subscription.
14. The Checkout URL is returned to the frontend.

### Duplicate subscription prevention

An important part of the Checkout implementation is preventing an organization from accidentally creating multiple subscriptions.

The server checks for existing subscriptions before creating another Checkout Session.

The implementation considers these statuses blocking:

- `active`
- `trialing`
- `past_due`
- `unpaid`
- `incomplete`
- `paused`

When a blocking subscription is found, the endpoint returns HTTP 409 rather than creating another subscription.

This check is performed server-side. It does not depend on whether the frontend displays an upgrade button.

### Customer association

Stripe customers are associated with TenantGuard organizations through metadata.

The customer metadata includes:

```text
organization_id
```

The subscription metadata also includes:

```text
organization_id
```

This association is important for identifying which organization owns a subscription when Stripe sends webhook events.

# 5. Stripe Customer Portal

**Endpoint:** `POST /api/billing/portal`

Instead of implementing every subscription-management screen from scratch, I integrated Stripe Customer Portal.

The portal allows customers to manage their billing through Stripe's hosted interface.

### Implemented workflow

1. The frontend requests a portal session for an organization.
2. The server verifies organization-admin authorization.
3. The organization's Stripe customer ID is retrieved from Supabase.
4. The server creates a Stripe Billing Portal session.
5. The customer is redirected to the returned portal URL.
6. The portal return URL points back to the application's billing page.

### Customer management scenarios

The integration supports the Stripe-configured portal operations, including:

- Managing payment methods.
- Viewing billing information.
- Managing subscription cancellation.
- Reversing scheduled cancellation when available through the portal configuration.

Stripe handles the hosted customer-management interface, while TenantGuard receives the resulting subscription changes through webhooks and reconciliation.

# 6. Billing overview and subscription reconciliation

**Endpoint:** `GET /api/billing/overview`

A subscription integration needs a reliable way to display current billing information.

The overview endpoint provides the information needed by the billing interface.

### Information returned

- Organization information.
- Current subscription plan.
- Stripe subscription status.
- Stripe customer and subscription identifiers.
- Subscription price information.
- Currency.
- Billing interval.
- Current billing period.
- Trial information.
- Scheduled cancellation information.
- Recent invoice history.
- Organization usage information.

The endpoint also retrieves current Stripe subscription information when necessary.

### Why reconciliation matters

Webhooks are asynchronous. A user may return to the application before a webhook has been processed, or a webhook may have failed temporarily.

For that reason, the billing overview does not rely exclusively on an old database snapshot.

The implementation can:

- Synchronize a known Stripe subscription.
- Recover subscription information from a completed Checkout Session.
- Check subscriptions associated with an existing Stripe customer.
- Reconcile the stored Supabase record with Stripe.
- Retrieve recent invoices.
- Detect multiple active subscriptions instead of silently choosing one.

The implementation retrieves up to 12 recent invoices for billing history.

### Handling multiple active subscriptions

The overview checks Stripe customer subscriptions when reconciliation is needed.

If multiple active subscriptions are detected, the application reports the ambiguity rather than silently switching the organization's subscription to an arbitrary one.

This prevents unexpected billing-state changes.

# 7. Stripe webhook integration

**Endpoint:** `POST /api/billing/webhook`

Webhooks are the central part of keeping Stripe and the application synchronized.

Stripe sends events when subscription and payment activity occurs. TenantGuard receives these events and updates the corresponding organization subscription record.

## Supported events

| Stripe event | Purpose |
|---|---|
| `checkout.session.completed` | Handles completed subscription Checkout |
| `customer.subscription.created` | Handles newly created subscriptions |
| `customer.subscription.updated` | Handles subscription changes |
| `customer.subscription.deleted` | Handles subscription deletion or cancellation |
| `invoice.payment_succeeded` | Handles successful invoice payments |
| `invoice.payment_failed` | Handles failed invoice payments |

## Webhook processing workflow

The webhook follows this sequence:

1. Receive the HTTP request.
2. Read the raw request body.
3. Read the Stripe signature header.
4. Verify the signature using the webhook signing secret.
5. Reject requests with invalid or missing signatures.
6. Claim the event through the database function.
7. Check whether the event is already processed or currently being processed.
8. Process the relevant Stripe event.
9. Retrieve current subscription information where applicable.
10. Resolve and validate the organization association.
11. Synchronize the subscription into Supabase.
12. Mark the event as processed.
13. Record errors if processing fails.

### Signature verification

The webhook uses Stripe's signature verification rather than trusting incoming JSON.

The raw request body is used for verification.

This is important because parsing and reserializing the request body before signature verification can change its representation and invalidate the signature.

Invalid signatures are rejected before event processing.

### Retrieving the current subscription

For these events:

- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

The handler retrieves the current subscription directly from Stripe before synchronizing it.

This is a deliberate reliability improvement.

Webhook events can be delivered out of order. An older event snapshot should not automatically overwrite a newer subscription state.

Retrieving the current Stripe subscription reduces the risk of synchronizing stale subscription information.

For Checkout completion, the handler retrieves the associated subscription where applicable.

For invoice events, the handler resolves the subscription ID and retrieves the current subscription before synchronization.

# 8. Webhook idempotency and concurrency protection

This was one of the most important hardening tasks in the integration.

### The problem

Stripe can deliver the same event multiple times.

Webhook requests can also arrive concurrently.

A simple implementation that inserts every event and processes it immediately can cause:

- Duplicate processing.
- Repeated database updates.
- Conflicting processing attempts.
- Inconsistent event status.
- Problems when a server crashes during processing.

A unique event ID alone is not enough to coordinate concurrent workers.

### Database-backed event processing

TenantGuard uses a dedicated table:

`public.stripe_webhook_events`

The table records:

| Field | Purpose |
|---|---|
| `event_id` | Unique Stripe event identifier |
| `event_type` | Stripe event type |
| `payload` | Stored event payload |
| `status` | Processing status |
| `attempts` | Number of processing attempts |
| `last_error` | Last processing error |
| `processed_at` | Successful completion time |
| `created_at` | Event creation time |
| `processing_started_at` | Start of the current processing attempt |
| `claim_token` | Identifies the current processing owner |

### Event processing states

| Status | Meaning |
|---|---|
| `pending` | Event recorded but not yet claimed |
| `processing` | A worker currently owns the event |
| `processed` | Event successfully completed |
| `failed` | Processing failed and can be retried |

### Atomic event claiming

The database function:

`public.claim_stripe_webhook_event(...)`

is responsible for claiming an event.

It uses database operations to ensure that only one concurrent request successfully claims an eligible event.

The function:

1. Inserts the event if it does not already exist.
2. Attempts to claim the event.
3. Increments the attempt counter.
4. Sets the status to `processing`.
5. Records the processing timestamp.
6. Assigns a unique claim token.
7. Returns the result of the claim attempt.

The function returns one of three outcomes:

| Result | Meaning |
|---|---|
| `claimed` | The current request owns the event |
| `processed` | The event was already completed |
| `busy` | Another request currently owns the event |

### Five-minute processing lease

A processing event can become eligible for recovery if its processing timestamp is older than five minutes.

This allows the application to recover from an interrupted worker instead of leaving an event permanently stuck in `processing`.

### Claim-token protection

Each processing attempt receives a unique claim token.

When a worker completes or fails an event, its database update is filtered by:

- Event ID.
- Claim token.
- Processing status.

If the worker no longer owns the claim, it cannot mark the event complete or failed.

This protects event-record ownership when an old worker resumes after a newer worker has reclaimed the event.

### Duplicate-event behavior

If an event is already processed, the webhook returns a successful duplicate acknowledgement:

```json
{
  "received": true,
  "duplicate": true
}
```

The event is not processed again.

If an event is currently owned by another worker, the endpoint responds with a retryable HTTP 409 response.

### Failed-event recovery

If event processing fails, the event is marked as failed, its processing claim is cleared, and the error is recorded.

A later delivery can claim the event again.

This gives the webhook handler a defined recovery path instead of permanently ignoring failed events.

### Database permissions

The claim function is restricted to the `service_role` database role.

Ordinary authenticated users cannot directly invoke the privileged event-claiming operation.

---

# 9. Subscription synchronization and organization ownership

**File:** `src/lib/stripe/sync-subscription.ts`

The synchronization helper maps Stripe subscription information to the correct TenantGuard organization.

This is more than copying a Stripe status into a database column.

The helper needs to establish which organization owns the Stripe subscription before updating billing information.

## Organization resolution

The implementation checks:

1. Subscription metadata.
2. Existing Stripe customer mapping.
3. Existing Stripe subscription mapping.

The available mappings are cross-checked.

If the customer mapping and subscription mapping disagree, or if metadata points to a different organization, synchronization rejects the mismatch.

It does not silently move a subscription between organizations.

This is particularly important in multi-tenant SaaS applications because subscription information is financially sensitive.

## Database synchronization

The helper updates the organization's subscription record using an upsert on `organization_id`.

It synchronizes information including:

- Stripe customer ID.
- Stripe subscription ID.
- Stripe Price ID.
- Subscription plan.
- Subscription status.
- Currency.
- Billing interval.
- Current billing period start and end.
- Trial start and end.
- Cancellation-at-period-end state.
- Cancellation timestamp.
- Subscription end timestamp.
- Updated timestamp.

This keeps the application database aligned with the current Stripe subscription.

## Subscription access mapping

The integration grants Pro access for:

| Stripe status | Application plan |
|---|---|
| `active` | Pro |
| `trialing` | Pro |
| `past_due` | Pro |
| Other statuses | Determined by the synchronization logic; not automatically granted Pro access |

Past-due subscriptions retain Pro access while payment recovery is possible.

The implementation also distinguishes a scheduled cancellation from an immediate cancellation.

A subscription with `cancel_at_period_end = true` remains active during its paid period. It should not be downgraded simply because cancellation has been scheduled.

When the subscription actually ends, the deletion event synchronizes the application back to the Free plan.

---

# 10. Database design

The integration uses two principal database tables.

## `public.subscriptions`

Stores the current subscription information for each organization.

Important constraints:

- `organization_id` is unique.
- `stripe_customer_id` is unique when present.
- `stripe_subscription_id` is unique when present.
- Subscription status is constrained to supported values.
- The plan uses a PostgreSQL enum.

### Plan enum

```sql
CREATE TYPE public.subscription_plan AS ENUM (
  'free',
  'pro'
);
```

### Subscription status

The supported stored statuses include:

```text
inactive
incomplete
incomplete_expired
trialing
active
past_due
canceled
unpaid
paused
```

## `public.stripe_webhook_events`

Stores webhook event payloads and processing information.

The table supports:

- Duplicate-event detection.
- Event processing history.
- Attempt tracking.
- Error recording.
- Processing ownership.
- Failed-event recovery.
- Stale-processing recovery.

## RLS and permissions

The subscriptions table has Row Level Security enabled.

Authenticated organization administrators can read the subscription record for their organization.

Ordinary authenticated users do not receive direct subscription write permissions.

Trusted server-side operations use the server-only Supabase admin client.

The webhook event table is also protected from direct access by ordinary application roles.

---

# 11. Security implementation

The integration was designed around server-side authorization and protected credentials.

### Stripe credentials

These environment variables are server-side only:

```env
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRO_MONTHLY_PRICE_ID=
```

They must never be exposed through client-side JavaScript or committed to source control.

### Supabase service-role key

The privileged Supabase client is kept in:

`src/lib/supabase/admin.ts`

The module imports `server-only`.

It is used for trusted server-side database operations such as webhook event processing and subscription synchronization.

### Authorization

The billing integration distinguishes between viewing billing and managing billing.

| User role | View billing | Start subscription | Manage billing |
|---|---|---|---|
| Organization Admin | Yes | Yes | Yes |
| Organization Member | Yes | No | No |

Authorization is verified on the server.

Hiding a button in the frontend is not treated as sufficient permission enforcement.

### Organization isolation

The checkout, portal, overview, and subscription synchronization flows validate organization ownership and access.

Stripe customer and subscription identifiers are checked against organization mappings before subscription records are updated.

### Webhook protection

- Raw-body signature verification.
- Unique event IDs.
- Database-backed event claiming.
- Claim-token ownership checks.
- Failed and stale event recovery.
- Server-only privileged database access.

These controls protect the integration against common webhook and authorization failures.

---

# 12. Complete testing and verification results

The integration was tested through actual TenantGuard application flows and Stripe Sandbox events.

I tested the complete billing lifecycle rather than relying only on a successful Checkout redirect.

**Results: 12/12 billing scenarios passed, plus five webhook-hardening scenarios passed.**

## A. Subscription lifecycle and billing tests

| # | Test case | Test procedure | Verified result |
|---:|---|---|---|
| 1 | Pro upgrade | Started a Pro subscription through TenantGuard Checkout using the TenantGuard sandbox environment in Stripe. | Stripe created the subscription, and TenantGuard displayed Pro / Active with $19/month pricing. |
| 2 | Scheduled cancellation | Opened Stripe Customer Portal and scheduled cancellation at the end of the billing period. | The cancellation was scheduled, but Pro access remained active during the paid period. |
| 3 | Undo scheduled cancellation | Reversed the scheduled cancellation through the portal. | Stripe and TenantGuard returned to the non-canceling active state. |
| 4 | Failed recurring payment | Advanced the Stripe test clock to trigger a recurring payment failure. | Stripe recorded the failed invoice and TenantGuard synchronized the Past Due status while retaining Pro access. |
| 5 | Payment recovery | Changed the test customer's default payment method to a successful test card and recovered the outstanding invoice. | The invoice became paid, and TenantGuard returned to Active / Pro. |
| 6 | Immediate cancellation | Immediately canceled a subscription belonging to a separate test organization. | TenantGuard synchronized Canceled status and returned the organization to the Free plan. |
| 7 | Duplicate subscription protection | Attempted Checkout again for an organization with an existing blocking subscription. | The endpoint returned HTTP 409 and prevented another subscription from being created. |
| 8 | Customer Portal | Opened the billing-management flow from TenantGuard. | The correct Stripe Customer Portal session opened. |
| 9 | Member read-only access | Accessed billing using a non-admin organization member. | Billing information was readable, but subscription management was not permitted. |
| 10 | Organization isolation | Tested billing access and management using different organizations. | An organization could not access or manage another organization's billing. |
| 11 | Webhook idempotency | Replayed an already-processed Stripe event. | The endpoint returned HTTP 200 with a duplicate acknowledgement, without processing the event again. |
| 12 | Refresh and persistence | Refreshed the application and retrieved billing information again after subscription changes. | The correct subscription state and invoice information persisted. |

### Test 1 — Pro upgrade

The subscription was created through the TenantGuard billing interface.

Verified:

- Checkout Session creation.
- Stripe subscription creation.
- Organization metadata.
- Webhook delivery.
- Supabase subscription synchronization.
- Pro plan display.
- Active status.
- $19 monthly price.

The billing interface displayed the correct subscription after returning from Checkout.

<badge color="success">PASS</badge>

### Test 2 — Scheduled cancellation

The subscription was managed through the Stripe Customer Portal.

Cancellation was scheduled for the end of the current billing period.

Verified:

- Stripe cancellation scheduling.
- Webhook delivery.
- `cancel_at_period_end = true`.
- Active subscription status.
- Pro access retained.

The application did not prematurely downgrade the organization.

<badge color="success">PASS</badge>

### Test 3 — Undo scheduled cancellation

The scheduled cancellation was reversed through the Customer Portal.

Verified:

- Stripe cancellation reversal.
- Subscription update event.
- Subscription synchronization.
- `cancel_at_period_end = false`.
- Active Pro status.

<badge color="success">PASS</badge>

### Test 4 — Failed recurring payment

A Stripe Sandbox test clock was used to advance the subscription into a recurring billing attempt.

The payment failed.

The failed invoice was visible in Stripe with a retry state, and the corresponding webhook was delivered successfully.

TenantGuard showed:

| Field | Result |
|---|---|
| Subscription status | Past Due |
| Plan | Pro |
| Access | Retained |
| Failed invoice | Recorded in Stripe |

This verified that a payment failure did not automatically remove Pro access.

<badge color="success">PASS</badge>

### Test 5 — Payment recovery

The test customer's default payment method was changed to Stripe's successful Sandbox test card:

```text
4242 4242 4242 4242
```

The outstanding invoice was recovered.

Verified:

- Invoice payment succeeded.
- Stripe delivered the relevant subscription and invoice events.
- Webhook processing succeeded.
- TenantGuard synchronized the subscription.
- Billing history showed the paid invoice.
- Status returned to Active / Pro.

<badge color="success">PASS</badge>

### Test 6 — Immediate cancellation

A separate test organization was used for immediate cancellation.

The subscription was canceled in Stripe, and the `customer.subscription.deleted` event was delivered.

TenantGuard displayed:

| Field | Result |
|---|---|
| Subscription status | Canceled |
| Current plan | Free |
| Monthly price | $0 |
| Previous paid invoice | Retained |

This verified that immediate cancellation and scheduled cancellation were handled differently.

<badge color="success">PASS</badge>

### Test 7 — Duplicate subscription protection

A second Checkout request was sent for an organization that already had a blocking subscription.

The endpoint returned:

```text
HTTP 409 Conflict
```

This confirmed that the server-side duplicate subscription check was working.

<badge color="success">PASS</badge>

### Test 8 — Stripe Customer Portal

The billing-management action was launched from TenantGuard.

Verified:

- Organization administrator authorization.
- Correct Stripe customer retrieval.
- Portal session creation.
- Redirect to the Stripe-hosted portal.

<badge color="success">PASS</badge>

### Test 9 — Member read-only billing

A non-admin organization member accessed the billing interface.

Verified:

- Billing overview access.
- Subscription information visibility.
- No permission to create a subscription.
- No permission to manage billing.

<badge color="success">PASS</badge>

### Test 10 — Organization isolation

Billing access was tested with different organization contexts.

Verified:

- Organization-specific subscription retrieval.
- Organization-admin authorization.
- Member access restrictions.
- Prevention of cross-organization billing access.

<badge color="success">PASS</badge>

### Test 11 — Webhook idempotency

A real Stripe event was retrieved through the Stripe SDK and signed using the SDK's webhook test-header generation.

The event was sent to the local webhook endpoint again after it had already been processed.

The response was:

```text
HTTP status: 200

{
  "received": true,
  "duplicate": true
}
```

The database attempt count remained unchanged.

This verified that a previously processed event was acknowledged without being processed again.

<badge color="success">PASS</badge>

### Test 12 — Refresh and persistence

After subscription changes, the application was refreshed and billing information was retrieved again.

Verified:

- Subscription state persisted in Supabase.
- Billing overview returned the correct organization data.
- Stripe subscription information remained synchronized.
- Invoice history remained available.

<badge color="success">PASS</badge>

---

## B. Additional webhook reliability tests

Beyond the 12 billing scenarios, I tested the database-backed webhook claim mechanism directly.

These tests focused on concurrency and recovery rather than ordinary subscription behavior.

| # | Test | Procedure | Result |
|---:|---|---|---|
| 1 | Normal webhook processing | Processed a real subscription update event. | Event marked processed; attempts = 1; claim cleared. |
| 2 | Duplicate event delivery | Replayed the same processed event. | Duplicate acknowledged; attempts unchanged. |
| 3 | Concurrent event claims | Attempted to claim the same event concurrently. | One claim succeeded; the other returned busy. |
| 4 | Failed-event recovery | Marked a claimed event as failed and attempted to claim it again. | Event was reclaimed with an incremented attempt count and a new token. |
| 5 | Stale-processing recovery | Set a processing timestamp six minutes in the past and attempted to reclaim the event. | Event was successfully reclaimed after the five-minute lease. |

### Concurrent claim test

The controlled database test returned:

```text
['busy', 'claimed']
```

Only one request obtained ownership of the event.

The database record showed:

- Status: `processing`
- Attempts: `1`
- Claim token: assigned

This verified atomic claim behavior at the database level.

### Failed-event recovery test

The test:

1. Claimed an event.
2. Deliberately marked it as failed.
3. Cleared its processing timestamp and claim token.
4. Attempted to claim it again.

The second claim succeeded.

The record showed:

- Status: `processing`
- Attempts: `2`
- New claim token assigned.
- Previous error cleared.

### Stale-processing recovery test

The test:

1. Claimed an event.
2. Set its processing timestamp to six minutes in the past.
3. Attempted to claim it again.

The second claim succeeded.

This verified that the five-minute processing lease allowed recovery from stale event ownership.

**Testing distinction:** The concurrency, failed-event, and stale-event scenarios were controlled database-level tests of the claim function. They were not simultaneous end-to-end HTTP load tests.

---

## C. Final webhook verification after security hardening

After the webhook and subscription synchronization logic were hardened, an additional end-to-end test was performed through TenantGuard.

The test used:

1. An existing active Pro subscription.
2. TenantGuard's Billing page.
3. Stripe Customer Portal.
4. A scheduled cancellation.
5. A cancellation reversal.
6. The local Stripe webhook listener.
7. Supabase webhook event records.

### Final expected and observed state

| Check | Result |
|---|---|
| Subscription remained Pro | PASS |
| Subscription remained Active | PASS |
| Cancellation reversal synchronized | PASS |
| `cancel_at_period_end` became `false` | PASS |
| Webhook events marked `processed` | PASS |
| Processing timestamps cleared | PASS |
| Claim tokens cleared | PASS |
| No processing errors recorded | PASS |

Both subscription updates were successfully processed by the latest webhook implementation.

This final test exercised the updated current-subscription retrieval and organization-mapping validation logic.

---

## D. Code and database validation

After the final implementation changes, these validation commands were executed.

### TypeScript

```powershell
npx tsc --noEmit
```

Result:

```text
No TypeScript errors.
```

### Supabase database lint

```powershell
npx supabase db lint
```

Result:

```text
Linting schema: extensions
Linting schema: public

No schema errors found
```

### Migration

The webhook-hardening migration was applied to the local Supabase database:

```text
20261223190000_improve_stripe_webhook_idempotency.sql
```

It added the processing lease and claim token fields and introduced the event-claiming database function.

---

# 13. Important implementation files

The Stripe integration is separated into dedicated server-side modules.

| File | Responsibility |
|---|---|
| `src/lib/stripe/server.ts` | Initializes the Stripe SDK and provides the configured Pro Price ID |
| `src/lib/stripe/auth.ts` | Verifies organization billing authorization |
| `src/lib/stripe/sync-subscription.ts` | Validates Stripe organization mappings and synchronizes subscription data |
| `src/lib/supabase/admin.ts` | Provides the server-only privileged Supabase client |
| `src/app/api/billing/checkout/route.ts` | Creates Stripe Checkout Sessions |
| `src/app/api/billing/portal/route.ts` | Creates Stripe Customer Portal sessions |
| `src/app/api/billing/overview/route.ts` | Retrieves and reconciles billing information |
| `src/app/api/billing/webhook/route.ts` | Verifies and processes Stripe webhook events |
| `supabase/migrations/20261223190000_improve_stripe_webhook_idempotency.sql` | Adds database-backed webhook claim and recovery support |

---

# 14. Local development and Stripe Sandbox setup

The integration was developed locally using the Stripe CLI in Docker.

## Requirements

- Node.js and npm.
- Docker Desktop.
- Supabase CLI.
- Stripe sandbox account.
- A configured Stripe Pro monthly Price.

## Environment variables

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000

STRIPE_SECRET_KEY=
STRIPE_PRO_MONTHLY_PRICE_ID=
STRIPE_WEBHOOK_SECRET=
```

The Supabase URL, publishable key, and server-only service-role key must also be configured for the application.

Never commit actual Stripe credentials or the Supabase service-role key.

## Start the application

Start the local Supabase stack:

```powershell
npx supabase start
```

Start Next.js:

```powershell
npm run dev
```

## Start the local Stripe webhook listener

The local listener forwards Stripe events to:

```text
http://localhost:3000/api/billing/webhook
```

A Docker-based Stripe CLI listener can be started with:

```powershell
docker run --rm -it `
  -e STRIPE_API_KEY `
  stripe/stripe-cli:latest listen `
  --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.payment_succeeded,invoice.payment_failed `
  --forward-to http://host.docker.internal:3000/api/billing/webhook
```

The listener prints a webhook signing secret.

Configure that value as `STRIPE_WEBHOOK_SECRET` in `.env.local`, then restart the Next.js development server.

The listener must remain running while local webhook events are being tested.

The local signing secret is not the production webhook signing secret.

---

# 15. Deployment Status and Further Improvements

TenantGuard is deployed and operational on Vercel.

The Stripe subscription integration is implemented and verified using Stripe Sandbox. It supports Checkout, Customer Portal, subscription synchronization, webhook signature verification, and database-backed webhook idempotency.

### Current deployment status

- Application deployed on Vercel.
- Stripe subscription functionality tested using TenantGuard sandbox credentials.
- Documented billing and webhook-hardening scenarios passed in Stripe Sandbox.
- Broader application and security test cases were also verified against the production deployment.
- Live Stripe payment processing has not been enabled or claimed.
- No live customer transactions are claimed.

### Requirements before enabling live payments

- Configure Stripe live-mode API credentials.
- Configure the live-mode webhook signing secret and endpoint.
- Verify required production environment variables.
- Confirm all required database migrations are applied to the hosted database.
- Verify live-mode webhook delivery and subscription synchronization.
- Perform controlled end-to-end verification before accepting live payments.

### Potential future improvements

- Automated regression tests for billing API routes.
- Dedicated webhook integration tests.
- Monitoring and alerting for webhook failures.
- Administrative webhook event replay tools.
- Additional subscription plans and pricing options.
- Enhanced subscription reconciliation observability.

These improvements are potential future enhancements, not unfinished requirements for the documented Stripe Sandbox implementation.

# 16. What this integration demonstrates

This project demonstrates practical Stripe subscription engineering beyond a basic Checkout implementation.

It covers:

**Checkout and customer management**
- Stripe customer creation and organization association.
- Subscription-mode Checkout Sessions.
- Customer Portal integration.
- Duplicate subscription prevention.

**Subscription lifecycle**
- Subscription creation and updates.
- Scheduled cancellation.
- Cancellation reversal.
- Immediate cancellation.
- Failed recurring payments.
- Payment recovery.
- Invoice history.

**Webhook engineering**
- Stripe signature verification.
- Event processing.
- Current subscription retrieval.
- Duplicate event detection.
- Atomic event claiming.
- Concurrent claim protection.
- Failed-event recovery.
- Stale-processing recovery.
- Claim-token ownership validation.

**Application and database security**
- Admin-only billing management.
- Member read-only billing access.
- Organization-level subscription isolation.
- Server-only Stripe credentials.
- Protected service-role database operations.
- Cross-checking Stripe customer, subscription, and organization mappings.

**Testing**
- 12 completed billing scenarios.
- Five additional webhook-hardening scenarios.
- Final end-to-end webhook verification.
- TypeScript validation.
- Supabase database lint.

---

# 17. Why this matters to SaaS businesses

For a subscription-based SaaS, payment integration is part of the application's core business logic.

A successful payment should activate the correct subscription. A failed payment should trigger the intended access policy. A cancellation should not remove access prematurely. A duplicate webhook should not create duplicate effects. And no organization should ever receive another organization's subscription state.

This integration was built around those requirements.

The result is a subscription billing implementation that handles the normal customer journey as well as important failure and recovery scenarios.

**If you're building a SaaS application or need to improve an existing Stripe integration, the same engineering principles apply:** reliable Checkout, customer management, subscription synchronization, secure webhooks, idempotency, and tested payment lifecycle behavior.

---

## Project information

**Project:** TenantGuard Stripe Subscription Integration

**GitHub Repository:** [https://github.com/Ridoy-Mondol/tenantguard](https://github.com/Ridoy-Mondol/tenantguard)

**Portfolio Case Study:** [https://ahatashamul.com/portfolio/tenantguard](https://ahatashamul.com/portfolio/tenantguard)

**Environment tested:** Stripe Sandbox (TenantGuard sandbox)

**Application deployment:** Vercel production deployment

**Implementation status:** Completed and deployed; Stripe billing verified in TenantGuard sandbox.

*This is an independent portfolio implementation. Stripe subscription and webhook functionality was verified using sandbox transactions. No live customer payments or live production transactions are claimed.*