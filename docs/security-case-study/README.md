# TenantGuard — Multi-Tenant SaaS & Supabase Security Case Study

## Overview

TenantGuard is a multi-tenant CRM application built with Next.js, TypeScript, Supabase, and PostgreSQL.

It provides organization-based workspaces, team management, lead management, notifications, and Stripe subscription billing.

This case study documents the application's database architecture, PostgreSQL security review, permission hardening, and verification process.

**Project status:** Implemented and deployed. Application and security test cases were subsequently executed against the production deployment and passed without requiring changes.

## What the Project Demonstrates

- Multi-tenant application architecture with organization-level data isolation.
- Supabase Auth and server-side authentication.
- PostgreSQL Row Level Security (RLS) and organization-based access policies.
- Least-privilege database permissions.
- Restricted PostgreSQL function execution.
- Role-based organization administration.
- Secure team invitation workflows.
- Stripe Checkout, Customer Portal, subscription synchronization, and webhook handling.
- Database-backed webhook idempotency and event recovery.

## Technology Stack

- **Frontend and application:** Next.js, React, TypeScript
- **Backend and authentication:** Next.js API routes, Supabase Auth
- **Database:** PostgreSQL, Supabase
- **Database security:** RLS, PostgreSQL grants, function permissions
- **Billing:** Stripe
- **Testing and development:** Vitest, Supabase CLI, Docker

## Security Review and Remediation

The database security review identified excessive table-level privileges assigned to application roles and unnecessary PostgreSQL function execution permissions.

The remediation included:

- Revoking unnecessary privileges from `anon`, `authenticated`, and `PUBLIC` where applicable.
- Restricting default table and sequence privileges.
- Applying explicit minimum application-role grants.
- Restricting profile updates to permitted columns.
- Preventing direct application execution of trigger functions.
- Retaining only the required function execution permissions.
- Adding an organization-row lock to serialize organization member role changes.

The findings, remediation details, and supporting evidence are documented in the accompanying security reports.

## Verification Summary

| Verification area | Result |
|---|---|
| Automated application route tests | 16 passed |
| Database privilege verification | Passed |
| PostgreSQL function permission verification | Passed |
| Supabase schema lint | Passed |
| Production application and security test cases | Passed; no changes required |
| Stripe billing scenarios | 12 passed in Stripe Sandbox |
| Additional webhook-hardening scenarios | 5 passed in Stripe Sandbox |

The automated Vitest suite checks the existence of 16 expected application routes. It is not an automated RLS or tenant-isolation test suite.

Production application and security scenarios were manually executed. Stripe billing and webhook-hardening scenarios were verified using the TenantGuard sandbox environment in Stripe; this does not represent live payment processing.

## Documentation

- [Database Architecture](architecture.md)
- [Security Audit Log](security-audit.md)
- [Identified Vulnerabilities](vulnerabilities.md)
- [Security Fixes](security-fixes.md)
- [Test Results](test-results.md)
- [Stripe Subscription Integration](stripe-subscriptions.md)

## Evidence

The `screenshots/` directory contains database permission and schema-lint evidence, including before-and-after ACL inspection.

## Project Status

The application is implemented and deployed. The documented security remediations have been applied and verified locally, and the reported application and security test cases have passed in production.

Stripe subscription billing was verified using the TenantGuard sandbox environment in Stripe. Live payment processing is not claimed as part of this case study.