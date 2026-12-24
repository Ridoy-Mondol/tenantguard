"use client";

import {
  CheckCircle2,
  CreditCard,
  Database,
  KeyRound,
  LockKeyhole,
  Server,
  ShieldCheck,
  Users,
  Webhook,
} from "lucide-react";

import { PageHeading, Panel } from "./shared";

const securityControls = [
  {
    icon: Database,
    title: "Database-level tenant isolation",
    description:
      "Supabase Row Level Security policies enforce organization-scoped access to protected records. Access is controlled at the database level rather than relying only on frontend restrictions.",
    details: [
      "Organization membership-based access policies",
      "Protected reads and writes",
      "Database-enforced tenant boundaries",
    ],
    status: "Implemented",
  },
  {
    icon: Users,
    title: "Role-based access control",
    description:
      "TenantGuard distinguishes organization administrators from regular members and applies authorization checks to privileged operations.",
    details: [
      "Admin and Member roles",
      "Server-side authorization for privileged billing actions",
      "Read-only billing access for regular members",
    ],
    status: "Implemented",
  },
  {
    icon: KeyRound,
    title: "Privileged credential protection",
    description:
      "Privileged Supabase operations use a server-only client. The service-role credential is kept outside browser-side application code.",
    details: [
      "Server-only Supabase admin client",
      "Privileged operations restricted to server code",
      "No service-role key exposed to the browser",
    ],
    status: "Implemented",
  },
  {
    icon: CreditCard,
    title: "Secure subscription operations",
    description:
      "Stripe subscription operations run through server-side API routes with organization authorization and duplicate-subscription safeguards.",
    details: [
      "Server-side Checkout and Billing Portal sessions",
      "Organization ownership checks",
      "Duplicate subscription protection",
    ],
    status: "Implemented",
  },
  {
    icon: Webhook,
    title: "Webhook verification and reliability",
    description:
      "Stripe webhook requests are verified using their signatures before processing. Database-backed event claiming and processing states help handle duplicate deliveries and recover failed events.",
    details: [
      "Stripe webhook signature verification",
      "Database-backed event claiming",
      "Duplicate-event detection and retry recovery",
    ],
    status: "Implemented",
  },
  {
    icon: Server,
    title: "Server-side data operations",
    description:
      "Sensitive application operations are handled through protected server-side routes and Supabase authorization rather than trusting client-provided permissions.",
    details: [
      "Authenticated server-side requests",
      "Organization-scoped data access",
      "Restricted privileged database operations",
    ],
    status: "Implemented",
  },
];

const verificationResults = [
  {
    title: "Organization isolation",
    description:
      "Verified that organization data remains isolated between different organizations.",
    status: "Passed",
  },
  {
    title: "Member billing permissions",
    description:
      "Verified that regular members can view billing information but cannot perform administrator-only billing operations.",
    status: "Passed",
  },
  {
    title: "Duplicate subscription protection",
    description:
      "Verified that an organization with an existing subscription cannot create another subscription through Checkout.",
    status: "Passed",
  },
  {
    title: "Webhook duplicate-event handling",
    description:
      "Verified that a previously processed Stripe event is acknowledged as a duplicate without being processed again.",
    status: "Passed",
  },
  {
    title: "Concurrent webhook event claims",
    description:
      "Verified at the database-function level that concurrent claims do not both acquire ownership of the same event.",
    status: "Passed",
  },
  {
    title: "Webhook retry and recovery",
    description:
      "Verified database-level recovery for failed events and events with stale processing claims.",
    status: "Passed",
  },
  {
    title: "Signed webhook delivery",
    description:
      "Verified that a valid Stripe-signed event can be accepted and processed by the webhook endpoint.",
    status: "Verified",
  },
];

function StatusPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
      <CheckCircle2 className="size-3" />
      {children}
    </span>
  );
}

export function SecurityPage() {
  return (
    <>
      <PageHeading
        title="Security & Access Controls"
        description="How TenantGuard protects organization data, controls access, and secures subscription operations."
      />

      <Panel className="mb-6">
        <div className="flex items-start gap-4 p-5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <ShieldCheck className="size-6 text-primary" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">Security is enforced across the application</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              TenantGuard uses database-level access policies, server-side authorization, protected
              credentials, and verified Stripe webhooks to protect its multi-tenant application.
            </p>
          </div>
        </div>
      </Panel>

      <section>
        <div className="mb-4">
          <h2 className="text-sm font-semibold">Security architecture</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            The security controls implemented throughout TenantGuard.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {securityControls.map((control) => {
            const Icon = control.icon;

            return (
              <Panel key={control.title}>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <Icon className="size-5 text-primary" />
                    </div>

                    <StatusPill>{control.status}</StatusPill>
                  </div>

                  <h3 className="mt-4 text-sm font-semibold">{control.title}</h3>

                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {control.description}
                  </p>

                  <ul className="mt-4 space-y-2">
                    {control.details.map((detail) => (
                      <li
                        key={detail}
                        className="flex items-start gap-2 text-xs text-muted-foreground"
                      >
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Panel>
            );
          })}
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-sm font-semibold">Security verification</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Results from the security and billing scenarios exercised during TenantGuard
            development.
          </p>
        </div>

        <Panel>
          <div className="divide-y">
            {verificationResults.map((result) => (
              <div key={result.title} className="flex items-start justify-between gap-4 p-4 sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />

                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold">{result.title}</h3>

                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {result.description}
                    </p>
                  </div>
                </div>

                <StatusPill>{result.status}</StatusPill>
              </div>
            ))}
          </div>
        </Panel>
      </section>

      <Panel className="mt-6">
        <div className="flex items-start gap-3 p-5">
          <LockKeyhole className="mt-0.5 size-4 shrink-0 text-muted-foreground" />

          <div>
            <h3 className="text-xs font-semibold">About these verification results</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              These results describe specific scenarios verified during development. They are not a
              third-party penetration test, independent security audit, compliance certification, or
              guarantee that the application is free of vulnerabilities.
            </p>
          </div>
        </div>
      </Panel>
    </>
  );
}
