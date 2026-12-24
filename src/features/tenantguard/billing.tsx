"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CreditCard,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useOrganization } from "./organization-store";
import { PageHeading, Panel, Status, formatDate } from "./shared";

type Subscription = {
  plan: "free" | "pro";
  status: string;
  currency: string | null;
  billingInterval: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  trialEnd: string | null;
};

type Invoice = {
  id: string;
  number: string | null;
  date: string;
  amount: number;
  currency: string;
  status: string;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
};

type BillingOverview = {
  organization: {
    id: string;
    name: string;
  };
  subscription: Subscription;
  usage: {
    leads: number;
    members: number;
  };
  invoices: Invoice[];
  billingWarning: string | null;
  activeSubscriptionCount: number;
};

function formatStatus(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount);
}

export function BillingPage() {
  const { currentOrganization, currentOrganizationId, currentRole } = useOrganization();

  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<"checkout" | "portal" | "downgrade" | null>(
    null,
  );
  const [error, setError] = useState("");

  const isAdmin = currentRole === "Admin";
  const organizationId = currentOrganizationId;

  const loadOverview = useCallback(async () => {
    if (!organizationId) {
      setOverview(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const currentUrl = new URL(window.location.href);
      const checkoutSessionId = currentUrl.searchParams.get("session_id");

      const query = new URLSearchParams({ organizationId });

      if (checkoutSessionId) {
        query.set("session_id", checkoutSessionId);
      }

      const response = await fetch(`/api/billing/overview?${query.toString()}`, {
        cache: "no-store",
      });

      const data = (await response.json()) as BillingOverview | { error?: string };

      if (!response.ok) {
        throw new Error(
          "error" in data && data.error ? data.error : "Unable to load billing information.",
        );
      }

      setOverview(data as BillingOverview);

      if (checkoutSessionId) {
        currentUrl.searchParams.delete("session_id");
        currentUrl.searchParams.delete("checkout");

        window.history.replaceState(
          {},
          "",
          `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load billing information.");
      setOverview(null);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function startBillingAction(action: "checkout" | "portal") {
    if (!organizationId || !isAdmin) return;

    setActionLoading(action);
    setError("");

    try {
      const response = await fetch(`/api/billing/${action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ organizationId }),
      });

      const data = (await response.json()) as {
        url?: string;
        error?: string;
      };

      if (!response.ok || !data.url) {
        throw new Error(data.error || "Unable to start the billing process.");
      }

      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setActionLoading(null);
    }
  }

  async function scheduleDowngrade() {
    if (!organizationId || !isAdmin || !isPro) return;

    const confirmed = window.confirm(
      "Downgrade this organization to the Free plan?\n\nYour Pro access will remain active until the end of the current billing period. After that, the subscription will end and the organization will move to the Free plan.",
    );

    if (!confirmed) return;

    setActionLoading("downgrade");
    setError("");

    try {
      const response = await fetch("/api/billing/downgrade", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ organizationId }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to schedule the downgrade.");
      }

      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to schedule the downgrade. Please try again.",
      );
    } finally {
      setActionLoading(null);
    }
  }

  const subscription = overview?.subscription;
  const isPro = subscription?.plan === "pro";
  const hasBillingAccount = subscription?.status !== "inactive";

  const leads = overview?.usage.leads ?? 0;
  const members = overview?.usage.members ?? 0;

  function openInvoice(invoice: Invoice) {
    const url = invoice.invoicePdf || invoice.hostedInvoiceUrl;

    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  if (!organizationId) {
    return (
      <>
        <PageHeading
          title="Billing & subscription"
          description="A plan that grows with your relationships."
        />
        <Panel title="No organization selected">
          <p className="p-6 text-sm text-muted-foreground">
            Select an organization to view its billing information.
          </p>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title="Billing & subscription"
        description="A plan that grows with your relationships."
      >
        <Button variant="outline" onClick={() => void loadOverview()} disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          Refresh
        </Button>
      </PageHeading>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {overview?.billingWarning && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-700 dark:text-amber-300"
        >
          <p className="font-semibold">Multiple active subscriptions detected</p>
          <p className="mt-1">{overview.billingWarning}</p>
        </div>
      )}

      {loading && !overview ? (
        <Panel title="Loading billing information">
          <div className="flex items-center gap-3 p-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading subscription and invoice information...
          </div>
        </Panel>
      ) : overview ? (
        <>
          <Panel
            title="Current subscription"
            description={overview.organization.name}
            action={<Status value={formatStatus(subscription?.status ?? "inactive")} />}
          >
            <div className="flex flex-wrap items-center gap-6 p-6">
              <div className="flex size-14 items-center justify-center rounded-lg bg-info-soft text-primary">
                <CreditCard className="size-6" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-lg font-semibold">{isPro ? "Pro plan" : "Free plan"}</h2>
                  <span className="status status-lost">
                    {isPro ? "Paid subscription" : "Current plan"}
                  </span>
                </div>

                <p className="mt-1 text-xs text-muted-foreground">
                  {isPro
                    ? "Your organization has access to TenantGuard Pro."
                    : "The essentials for your first great connections."}
                </p>

                {subscription?.currentPeriodEnd && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {subscription.cancelAtPeriodEnd
                      ? "Subscription ends on "
                      : subscription.status === "canceled"
                        ? "Subscription ended on "
                        : "Next billing date: "}
                    {formatDate(subscription.currentPeriodEnd)}
                  </p>
                )}

                {subscription?.trialEnd && subscription.status === "trialing" && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Trial ends on {formatDate(subscription.trialEnd)}
                  </p>
                )}
              </div>

              <div>
                <span className="text-3xl font-semibold">{isPro ? "$19" : "$0"}</span>
                <span className="text-xs text-muted-foreground"> / month</span>
              </div>
            </div>

            <div className="grid gap-6 border-t p-6 sm:grid-cols-2">
              <Usage label="Leads" used={leads} limit={isPro ? null : 100} />
              <Usage label="Team members" used={members} limit={isPro ? null : 10} />
            </div>

            {isPro && subscription?.cancelAtPeriodEnd && (
              <div className="border-t px-6 py-4 text-sm text-muted-foreground">
                Your subscription is scheduled to cancel at the end of the current billing period.
                You can manage it in the Stripe portal.
              </div>
            )}
          </Panel>

          <h2 className="mb-1 mt-8 text-lg font-semibold">Simple plans. Room to grow.</h2>
          <p className="mb-5 text-xs text-muted-foreground">
            Monthly pricing in USD. Payments are processed securely through Stripe.
          </p>

          <div className="grid gap-5 md:grid-cols-2">
            <Plan
              name="Free"
              price="0"
              description="A solid foundation for your organization."
              features={[
                "100 leads",
                "10 team members",
                "Organization-private notes",
                "Core CRM dashboard",
                "Security-focused architecture",
              ]}
              current={!isPro}
              actionLabel={
                !isPro
                  ? "Your current plan"
                  : subscription?.cancelAtPeriodEnd
                    ? "Downgrade scheduled"
                    : "Downgrade to Free"
              }
              disabled={
                !isPro ||
                !isAdmin ||
                Boolean(subscription?.cancelAtPeriodEnd) ||
                actionLoading !== null
              }
              loading={actionLoading === "downgrade"}
              onChoose={() => void scheduleDowngrade()}
            />

            <Plan
              name="Pro"
              price="19"
              description="More opportunity, without the limits."
              features={[
                "Unlimited leads",
                "Unlimited team members",
                "Organization-private notes",
                "Advanced reporting",
                "Priority support",
              ]}
              current={isPro}
              actionLabel={isPro ? "Your current plan" : "Upgrade to Pro"}
              disabled={!isPro && !isAdmin}
              loading={actionLoading === "checkout"}
              onChoose={() => void startBillingAction("checkout")}
            />
          </div>

          <div className="mt-7">
            <Panel title="Compare plans">
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>What's included</th>
                      <th>Free</th>
                      <th>Pro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Leads", "100", "Unlimited"],
                      ["Team members", "10", "Unlimited"],
                      ["Private notes", "Included", "Included"],
                      ["Organization isolation", "Included", "Included"],
                      ["Advanced reporting", "—", "Included"],
                      ["Support", "Community", "Priority"],
                    ].map((row) => (
                      <tr key={row[0]}>
                        {row.map((cell, index) => (
                          <td key={index} className={index === 2 ? "font-medium text-primary" : ""}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <div className="mt-7">
            <Panel
              title="Billing history"
              description="Invoices issued for this organization's Stripe subscriptions."
              action={
                <span className="status status-new">
                  {overview.invoices.length}{" "}
                  {overview.invoices.length === 1 ? "invoice" : "invoices"}
                </span>
              }
            >
              {overview.invoices.length === 0 ? (
                <div className="p-8 text-center">
                  <CreditCard className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium">No invoices yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your Stripe invoices will appear here after your first payment.
                  </p>
                </div>
              ) : (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>
                          <span className="sr-only">Download</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.invoices.map((invoice) => (
                        <tr key={invoice.id}>
                          <td className="font-medium">{invoice.number || invoice.id}</td>
                          <td className="text-muted-foreground">{formatDate(invoice.date)}</td>
                          <td>{formatCurrency(invoice.amount, invoice.currency)}</td>
                          <td>
                            <Status value={formatStatus(invoice.status)} dot={false} />
                          </td>
                          <td>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Open invoice ${invoice.number || invoice.id}`}
                              disabled={!invoice.invoicePdf && !invoice.hostedInvoiceUrl}
                              onClick={() => openInvoice(invoice)}
                            >
                              <Download />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>

          <div className="mt-7">
            <Panel
              title="Manage subscription"
              description="Update your payment method, view invoices, or manage cancellation through Stripe."
            >
              <div className="flex flex-wrap items-center justify-between gap-4 p-6">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-info-soft text-primary">
                    <CreditCard className="size-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Stripe Customer Portal</p>
                    <p className="text-xs text-muted-foreground">Securely managed by Stripe.</p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  disabled={!isAdmin || !hasBillingAccount || actionLoading !== null}
                  onClick={() => void startBillingAction("portal")}
                >
                  {actionLoading === "portal" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowUpRight className="size-4" />
                  )}
                  Manage subscription
                </Button>
              </div>

              {!isAdmin && (
                <p className="border-t px-6 py-3 text-xs text-muted-foreground">
                  Only organization admins can manage billing.
                </p>
              )}
            </Panel>
          </div>
        </>
      ) : (
        <Panel title="Billing information unavailable">
          <div className="p-6">
            <p className="text-sm text-muted-foreground">
              We couldn't load billing information for this organization.
            </p>
            <Button className="mt-4" variant="outline" onClick={() => void loadOverview()}>
              Try again
            </Button>
          </div>
        </Panel>
      )}
    </>
  );
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const percentage = limit === null ? 0 : Math.min(100, (used / limit) * 100);

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {used} used
          {limit === null ? " · Unlimited" : ` of ${limit}`}
        </span>
      </div>

      {limit !== null && (
        <div className="pipeline-track mt-3">
          <div className="pipeline-bar bg-primary" style={{ width: `${percentage}%` }} />
        </div>
      )}
    </div>
  );
}

function Plan({
  name,
  price,
  description,
  features,
  current = false,
  actionLabel,
  disabled = false,
  loading = false,
  onChoose,
}: {
  name: string;
  price: string;
  description: string;
  features: string[];
  current?: boolean;
  actionLabel: string;
  disabled?: boolean;
  loading?: boolean;
  onChoose: () => void;
}) {
  return (
    <section className={`panel p-6 ${!current ? "border-primary" : ""}`}>
      <div className="flex items-center justify-between">
        <span
          className={`flex size-10 items-center justify-center rounded-lg ${
            current ? "bg-muted text-muted-foreground" : "bg-info-soft text-primary"
          }`}
        >
          {current ? <CreditCard className="size-5" /> : <Sparkles className="size-5" />}
        </span>

        <span className={`status ${current ? "status-lost" : "status-new"}`}>
          {current ? "Current plan" : "For growing teams"}
        </span>
      </div>

      <h3 className="mt-5 text-lg font-semibold">{name}</h3>
      <p className="mt-2 text-xs text-muted-foreground">{description}</p>

      <div className="my-6">
        <span className="text-4xl font-semibold">${price}</span>
        <span className="text-xs text-muted-foreground"> / month</span>
      </div>

      <ul className="mb-7 space-y-3">
        {features.map((feature) => (
          <li key={feature} className="flex items-center gap-3 text-xs">
            <Check className="size-4 text-success" />
            {feature}
          </li>
        ))}
      </ul>

      <Button
        variant={current ? "outline" : "default"}
        className="w-full"
        disabled={current || disabled || loading}
        onClick={onChoose}
      >
        {loading && <Loader2 className="size-4 animate-spin" />}
        {actionLabel}
        {!current && !loading && <ArrowUpRight />}
      </Button>
    </section>
  );
}
