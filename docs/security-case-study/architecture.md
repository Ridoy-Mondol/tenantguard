# TenantGuard — Application and Database Architecture

## 1. Application Overview

TenantGuard is a multi-tenant CRM application. Each organization operates in its own workspace, and users access organization data according to their membership and assigned role.

The application uses:

- Next.js for the application and server-side API routes.
- Supabase Auth for user authentication.
- PostgreSQL for persistent application data.
- Row Level Security (RLS) and database privileges for data access enforcement.
- Stripe for subscription billing.

## 2. Database Schema

The application uses the following tables:

| Table | Purpose |
|---|---|
| `profiles` | Application-level user profile information |
| `organizations` | Organization workspaces and organization settings |
| `organization_members` | User membership and organization roles |
| `leads` | Organization-owned CRM leads |
| `lead_notes` | Notes associated with leads |
| `invitations` | Organization team invitations |
| `subscriptions` | Organization subscription and billing state |
| `stripe_webhook_events` | Stripe webhook event processing and idempotency |
| `activity_logs` | Organization activity history |
| `notifications` | User notifications |

## 3. Tenant Isolation and Authorization

Organization membership is the basis for accessing tenant-owned data.

The application distinguishes between two organization roles:

- **Admin:** Can perform organization administration tasks, manage team members, and access administrative billing operations.
- **Member:** Can use permitted organization features but cannot perform admin-only operations.

PostgreSQL RLS policies enforce row-level access restrictions. The database uses the `is_org_member` and `is_org_admin` helper functions to evaluate organization membership and administrative access in relevant policies.

Application-level checks provide an additional authorization layer, but they do not replace database enforcement.

## 4. Authentication and Profiles

Supabase Auth manages user identities and authentication.

The `profiles` table stores application-level profile information associated with authenticated users.

Profile and organization information is managed separately from authentication credentials. Sensitive server-side operations use server-side Supabase clients rather than exposing privileged credentials to the browser.

## 5. Team Invitations

The invitation workflow supports inviting users to an organization and accepting invitations through dedicated application routes.

The `invitations` table stores invitation records. Invitation creation and other privileged invitation operations are handled server-side.

The application supports both new-user password setup and acceptance by an existing account.

## 6. CRM and Organization Activity

The CRM uses the `leads` and `lead_notes` tables to store organization-owned customer information and related notes.

The `activity_logs` table records organization activity. The `notifications` table stores user-facing notifications.

Access to tenant-owned records is governed by the applicable database policies and application authorization checks.

## 7. Stripe Billing Architecture

Stripe handles recurring subscription billing.

The application provides server-side endpoints for:

- Creating Stripe Checkout sessions.
- Opening the Stripe Customer Portal.
- Retrieving billing and subscription information.
- Receiving and processing Stripe webhooks.

The `subscriptions` table stores the application's synchronized subscription state. The `stripe_webhook_events` table supports webhook event tracking and idempotent processing.

Webhook signatures are verified before processing. Privileged subscription synchronization and webhook operations use server-side database access.

Detailed billing and webhook behavior is documented in [Stripe Subscription Integration](stripe-subscriptions.md).

## 8. Database Security Layers

TenantGuard uses multiple database security controls:

1. **Row Level Security:** Restricts access to rows according to the authenticated user and organization membership.
2. **Table privileges:** Limits the database operations available to application roles.
3. **Column-level permissions:** Restricts profile updates to permitted columns.
4. **Function execution permissions:** Limits which roles can execute privileged database functions.
5. **Server-side privileged operations:** Keeps service-role operations out of browser-side code.

These controls work together. RLS alone is not a replacement for appropriate PostgreSQL grants and function permissions.

## 9. Database Migrations

The repository contains 13 Supabase migration files covering the initial schema and subsequent changes, including:

- Database security and function permissions.
- Organization and lead constraints.
- Invitation workflows.
- Activity logging and notifications.
- Profile and organization assets.
- Stripe webhook idempotency.
- Atomic subscription activity handling.

The migration history is maintained under `supabase/migrations/`.

## 10. Security Boundary

The application is designed so that organization membership and role authorization are enforced at the database and server layers, rather than relying only on frontend visibility or client-side checks.

The security audit and verification documents describe the identified permission issues, their remediation, and the tests performed.