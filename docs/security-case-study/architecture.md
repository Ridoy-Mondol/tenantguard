# Database Architecture

## Database Tables

| Table | Purpose |
|---|---|
| profiles | User profiles |
| organizations | Organization workspaces |
| organization_members | Organization membership and roles |
| leads | CRM leads |
| lead_notes | Lead notes and visibility |
| invitations | Team invitations |
| subscriptions | Organization subscriptions |
| stripe_webhook_events | Stripe webhook tracking |
| activity_logs | Organization activity history |

## Tenant Isolation

Each organization owns its own leads and notes.

Users access organization data according to their
membership and assigned role.

## Authentication

Supabase Auth manages user authentication and identities.

The profiles table stores application-level profile information.

## Security

PostgreSQL RLS policies enforce data access restrictions.
Database grants provide an additional permission layer.