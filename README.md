# TenantGuard

**A Multi-Tenant SaaS CRM Built with Next.js, Supabase, and PostgreSQL**

TenantGuard is a multi-tenant CRM application that helps organizations manage leads, team members, invitations, notifications, and subscription billing from separate workspaces.

The project focuses on more than application features. It also demonstrates database-level tenant isolation, PostgreSQL permission hardening, role-based access control, and secure server-side integrations.

**Live application:** https://tenantguard-lemon.vercel.app

---

## Features

### Organization and Team Management

- Multiple organization workspaces.
- Organization switching.
- Admin and Member roles.
- Team invitations and invitation acceptance.
- Organization logos and profile avatars.

### CRM

- Lead creation, editing, and management.
- Organization-scoped lead data.
- Lead notes and activity tracking.

### Notifications

- User-specific notifications.
- Read and unread states.
- Mark individual notifications or all notifications as read.

### Authentication and Authorization

- Supabase Authentication.
- Organization membership and role-based authorization.
- Protected application routes and server-side checks.

### Subscription Billing

- Stripe Checkout integration.
- Stripe Customer Portal.
- Subscription synchronization with Supabase.
- Webhook signature verification.
- Database-backed webhook event idempotency.
- Pro subscription at $19/month in Stripe Sandbox (TenantGuard sandbox).

---

## Security Engineering

A major part of TenantGuard involved reviewing and hardening its PostgreSQL security configuration.

### Database Security

- Row Level Security (RLS) on application tables.
- Organization membership checks through database helper functions.
- Admin-level authorization checks.
- Restricted table-level privileges for `anon` and `authenticated`.
- Restricted PostgreSQL function execution permissions.
- Column-level restrictions for profile updates.
- Server-side handling of sensitive invitation and billing operations.

### Security Findings Addressed

| Finding                                 | Remediation                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------- |
| Excessive PostgreSQL table privileges   | Revoked unnecessary privileges and restricted grants                        |
| Excessive PostgreSQL function execution | Restricted `EXECUTE` permissions and preserved required authorization paths |

The database permission fixes were applied and verified locally. The application and security test cases were subsequently executed against the production deployment and passed.

---

## Technology Stack

| Area              | Technologies                               |
| ----------------- | ------------------------------------------ |
| Frontend          | Next.js, React, TypeScript                 |
| Backend           | Next.js App Router, server-side API routes |
| Database          | Supabase, PostgreSQL                       |
| Authentication    | Supabase Auth                              |
| Database Security | PostgreSQL RLS, ACLs, database functions   |
| Payments          | Stripe Checkout, Customer Portal, Webhooks |
| Deployment        | Vercel                                     |
| Local Development | Docker, Supabase CLI                       |
| Testing           | Vitest, Supabase database linting          |

---

## Verification and Testing

The project was verified through automated checks, database-level verification, and manual application testing.

| Verification                                                 | Result                      |
| ------------------------------------------------------------ | --------------------------- |
| Automated route-file tests                                   | 16 passed                   |
| Local database migration and privilege checks                | Passed                      |
| PostgreSQL function permission checks                        | Passed                      |
| Supabase schema lint                                         | Passed                      |
| Application and security test cases on production deployment | Passed, manually executed   |
| Stripe billing scenarios                                     | 12 passed in Stripe Sandbox |
| Additional webhook-hardening scenarios                       | 5 passed in Stripe Sandbox  |

**Testing scope:** The 16 automated Vitest tests verify route-file existence, not application behavior or tenant isolation. Database permission checks were performed separately. The reported production application and security tests were manual. Stripe billing scenarios used Stripe Sandbox transactions; live payment processing has not been enabled or claimed.

---

## Architecture and Security Documentation

The detailed case study and technical evidence are available in [`docs/security-case-study/`](docs/security-case-study/).

| Document                                                               | Description                               |
| ---------------------------------------------------------------------- | ----------------------------------------- |
| [Case Study](docs/security-case-study/README.md)                       | Project overview and verification summary |
| [Architecture](docs/security-case-study/architecture.md)               | Application and database architecture     |
| [Security Audit](docs/security-case-study/security-audit.md)           | Database security audit findings          |
| [Vulnerability Findings](docs/security-case-study/vulnerabilities.md)  | Identified PostgreSQL permission issues   |
| [Security Fixes](docs/security-case-study/security-fixes.md)           | Implemented database permission hardening |
| [Test Results](docs/security-case-study/test-results.md)               | Verification methods and results          |
| [Stripe Integration](docs/security-case-study/stripe-subscriptions.md) | Subscription and webhook implementation   |

Screenshots documenting the database permission audit and verification are available in [`docs/security-case-study/screenshots/`](docs/security-case-study/screenshots/).

---

## Local Development

### Requirements

- Node.js
- npm
- Docker
- Supabase CLI

### Setup

```bash
git clone https://github.com/Ridoy-Mondol/tenantguard.git
cd tenantguard
npm install
```

Start the local Supabase environment:

```bash
npx supabase start
```

Configure the required application environment variables in your local environment file. Use local Supabase credentials for local development and never commit secrets.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Run Tests

```bash
npm test
```

Run a TypeScript check:

```bash
npx tsc --noEmit
```

Run the local database schema lint:

```bash
npx supabase db lint --local
```

---

## Project Status

**Status:** Completed and deployed.

TenantGuard is an independent portfolio project demonstrating full-stack SaaS development, Supabase/PostgreSQL security engineering, multi-tenant authorization, and Stripe subscription integration.

Stripe billing was implemented and verified using Stripe Sandbox (TenantGuard sandbox). No live customer payments or live Stripe transactions are claimed.

---

## License

This repository is an independent portfolio project. Contact the repository owner before reusing substantial portions of the implementation.
