# TenantGuard

A complete frontend-only, organization-first CRM built with TanStack Start, React 19, TypeScript, Tailwind CSS v4, and reusable shadcn controls.

## Local development

```sh
bun install
bun run dev
bun run test
```

Open the local address printed by the development server in VS Code or Cursor's browser.

## Frontend scope

The home page opens the **sample workspace**, not a signed-in account. Organization switching, lead CRUD, private notes, team invitations, profile edits, and organization onboarding update an isolated React preview store. Reloading resets those edits. Email invitations are not sent. Authentication, Google OAuth, password updates, account deletion, database operations, and Stripe actions explicitly report that they are not connected. Security findings and invoice history are clearly labeled examples, not real outcomes.

## Page coverage

- `/` — overview, metrics, lead growth, pipeline, recent leads, activity, plan summary
- `/leads`, `/leads/new`, `/leads/$leadId`, `/leads/$leadId/edit` — search, filters, CSV export, add/edit/delete, and private notes
- `/team` — members, invitations, role controls, and Admin/Member preview
- `/billing` — illustrative Free/Pro plans, comparison, usage, history, and unconnected Checkout/Portal actions
- `/security` — sample findings, severity/status filters, expandable details, before/after results, and export
- `/login`, `/signup`, `/forgot-password`, `/reset-password` — full forms, validation, password visibility, pending/error states
- `/onboarding` — organization creation form and sample administrator success state
- `/settings/profile`, `/settings/organization`, `/settings/account` — complete profile, workspace, and security settings
- Unknown paths use the shared 404 screen; route failures use the shared error boundary.

## Integration boundaries

- `src/features/tenantguard/types.ts` preserves the requested entities: profiles, organizations, organization_members, leads, lead_notes, invitations, subscriptions, and stripe_webhook_events.
- `sample-data.ts` holds fictional fixture records. `demo-store.tsx` owns temporary sample-only edits. Neither performs database requests.
- `src/services/tenantguard.ts` defines the future data-access contract and explicitly failing unconnected authentication/payment adapters.
- UI components live under `src/features/tenantguard`; individual TanStack route files provide page metadata and rendering. Shared navigation is in the root shell.
- Store local development configuration in an untracked `.env.local`. Never put service-role or private payment keys in browser code.

## Connecting real services later

1. Connect your auth/database provider and implement the data-access contract with the generated clients. Do not reuse the sample store as production persistence.
2. Register auth session changes and validate trusted identity with the auth server. Default confirmed signup must show a check-email state when no session is returned.
3. Resolve organization memberships after sign-in: no memberships → onboarding; existing membership → dashboard. Organization creation must atomically create an Admin membership for its creator.
4. Implement real organization-scoped queries and enforce access with database RLS. Frontend filtering and role controls are **not** security boundaries. Removed memberships must lose access immediately. No RLS policies or migrations are supplied here.
5. Replace password recovery with the real provider and validate a recovery session before updating credentials. Signed-in password changes must collect and submit the current password.
6. Connect Google OAuth, invitation delivery, Stripe Checkout/Customer Portal, and real webhook handling. Replace illustrative plan prices and limits with your actual product configuration.
7. Replace sample security findings with the actual automated security-test report. Never treat the fixture results as evidence of security.

## Framework note

The uploaded brief requested Next.js App Router. This Lovable host uses TanStack Start; that framework is preserved with real file-based routing rather than mixing incompatible routers. The domain types, services, and reusable React UI remain independently organized for further local development.
