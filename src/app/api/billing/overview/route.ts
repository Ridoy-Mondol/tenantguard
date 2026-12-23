import { NextResponse } from "next/server";

import { getStripe } from "@/lib/stripe/server";
import { requireOrganizationMember } from "@/lib/stripe/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { syncStripeSubscription } from "@/lib/stripe/sync-subscription";

export const runtime = "nodejs";

const ACCESS_STATUSES = new Set<string>(["active", "trialing", "past_due"]);

function getStripeId(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string"
  ) {
    return value.id;
  }

  return null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const organizationId = searchParams.get("organizationId");
    const checkoutSessionId = searchParams.get("session_id");

    if (!organizationId) {
      return NextResponse.json({ error: "Organization ID is required." }, { status: 400 });
    }

    // Any authenticated organization member can view billing information.
    const auth = await requireOrganizationMember(organizationId);

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [
      { data: initialSubscription, error: subscriptionError },
      { count: leads, error: leadsError },
      { count: members, error: membersError },
    ] = await Promise.all([
      supabaseAdmin
        .from("subscriptions")
        .select("stripe_subscription_id, stripe_customer_id")
        .eq("organization_id", organizationId)
        .maybeSingle(),

      supabaseAdmin
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId),

      supabaseAdmin
        .from("organization_members")
        .select("user_id", { count: "exact", head: true })
        .eq("organization_id", organizationId),
    ]);

    if (subscriptionError || leadsError || membersError) {
      console.error("Billing overview query failed:", {
        subscriptionError,
        leadsError,
        membersError,
      });

      return NextResponse.json({ error: "Unable to load billing overview." }, { status: 500 });
    }

    const stripe = getStripe();

    let customerId: string | null = initialSubscription?.stripe_customer_id ?? null;

    let synchronizedSubscriptionId: string | null = null;
    let billingWarning: string | null = null;
    let activeSubscriptionCount = 0;

    // Recover directly from the completed Checkout session.
    if (checkoutSessionId) {
      const session = await stripe.checkout.sessions.retrieve(checkoutSessionId);

      const sessionOrganizationId =
        session.client_reference_id ?? session.metadata?.["organization_id"] ?? null;

      if (
        session.mode !== "subscription" ||
        session.status !== "complete" ||
        sessionOrganizationId !== organizationId ||
        session.metadata?.["organization_id"] !== organizationId
      ) {
        return NextResponse.json(
          {
            error: "This Checkout session does not belong to this organization or is not complete.",
          },
          { status: 403 },
        );
      }

      const sessionCustomerId = getStripeId(session.customer);
      const sessionSubscriptionId = getStripeId(session.subscription);

      if (!sessionCustomerId || !sessionSubscriptionId) {
        return NextResponse.json(
          {
            error: "The completed Checkout session does not contain a subscription.",
          },
          { status: 409 },
        );
      }

      if (customerId && customerId !== sessionCustomerId) {
        return NextResponse.json(
          {
            error: "The Checkout customer does not match this organization's billing account.",
          },
          { status: 403 },
        );
      }

      const liveSubscription = await stripe.subscriptions.retrieve(sessionSubscriptionId);

      if (
        getStripeId(liveSubscription.customer) !== sessionCustomerId ||
        liveSubscription.metadata["organization_id"] !== organizationId
      ) {
        return NextResponse.json(
          {
            error: "The Stripe subscription could not be verified for this organization.",
          },
          { status: 403 },
        );
      }

      await syncStripeSubscription(liveSubscription);

      customerId = sessionCustomerId;
      synchronizedSubscriptionId = liveSubscription.id;
    }

    // Refresh an existing subscription directly from Stripe.
    if (!synchronizedSubscriptionId && initialSubscription?.stripe_subscription_id) {
      const liveSubscription = await stripe.subscriptions.retrieve(
        initialSubscription.stripe_subscription_id,
      );

      const liveCustomerId = getStripeId(liveSubscription.customer);

      if (liveCustomerId && customerId && liveCustomerId !== customerId) {
        throw new Error(
          "The saved Stripe subscription does not belong to the organization's billing customer.",
        );
      }

      if (
        liveSubscription.metadata["organization_id"] &&
        liveSubscription.metadata["organization_id"] !== organizationId
      ) {
        throw new Error("The saved Stripe subscription belongs to another organization.");
      }

      await syncStripeSubscription(liveSubscription);

      synchronizedSubscriptionId = liveSubscription.id;
      customerId = liveCustomerId ?? customerId;
    }

    // Recover subscriptions when the webhook was missed.
    if (customerId) {
      const result = await stripe.subscriptions.list({
        customer: customerId,
        status: "all",
        limit: 100,
      });

      const activeSubscriptions = result.data.filter((item) => ACCESS_STATUSES.has(item.status));

      activeSubscriptionCount = activeSubscriptions.length;

      if (activeSubscriptions.length > 1) {
        billingWarning =
          "Multiple active Stripe subscriptions were found for this organization. TenantGuard has not created another subscription. Please review the existing subscriptions in Manage subscription.";

        const alreadySelected = activeSubscriptions.some(
          (item) => item.id === synchronizedSubscriptionId,
        );

        if (!alreadySelected) {
          const savedSubscriptionId = initialSubscription?.stripe_subscription_id ?? null;

          const savedSubscription = savedSubscriptionId
            ? activeSubscriptions.find((item) => item.id === savedSubscriptionId)
            : undefined;

          if (savedSubscription) {
            await syncStripeSubscription(savedSubscription);
            synchronizedSubscriptionId = savedSubscription.id;
          }
        }
      } else if (activeSubscriptions.length === 1) {
        const onlyActiveSubscription = activeSubscriptions[0];

        if (onlyActiveSubscription && onlyActiveSubscription.id !== synchronizedSubscriptionId) {
          if (
            onlyActiveSubscription.metadata["organization_id"] &&
            onlyActiveSubscription.metadata["organization_id"] !== organizationId
          ) {
            throw new Error(
              "The Stripe customer has a subscription associated with another organization.",
            );
          }

          await syncStripeSubscription(onlyActiveSubscription);

          synchronizedSubscriptionId = onlyActiveSubscription.id;
        }
      }
    }

    // Read the synchronized subscription from Supabase.
    const { data: subscription, error: refreshedSubscriptionError } = await supabaseAdmin
      .from("subscriptions")
      .select(
        "plan, status, currency, billing_interval, current_period_start, current_period_end, cancel_at_period_end, trial_end, stripe_customer_id",
      )
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (refreshedSubscriptionError) {
      console.error("Unable to load synchronized subscription:", refreshedSubscriptionError);

      return NextResponse.json(
        { error: "Unable to load subscription information." },
        { status: 500 },
      );
    }

    type BillingInvoice = {
      id: string;
      number: string | null;
      date: string;
      amount: number;
      currency: string;
      status: string;
      hostedInvoiceUrl: string | null;
      invoicePdf: string | null;
    };

    let invoices: BillingInvoice[] = [];

    const invoiceCustomerId = subscription?.stripe_customer_id ?? customerId;

    if (invoiceCustomerId) {
      const invoiceResult = await stripe.invoices.list({
        customer: invoiceCustomerId,
        limit: 12,
      });

      invoices = invoiceResult.data.map((invoice) => ({
        id: invoice.id,
        number: invoice.number,
        date: new Date(invoice.created * 1000).toISOString(),
        amount: invoice.amount_paid / 100,
        currency: invoice.currency,
        status: invoice.status ?? "unknown",
        hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
        invoicePdf: invoice.invoice_pdf ?? null,
      }));
    }

    return NextResponse.json(
      {
        organization: {
          id: auth.organization.id,
          name: auth.organization.name,
        },

        subscription: subscription
          ? {
              plan: subscription.plan,
              status: subscription.status,
              currency: subscription.currency,
              billingInterval: subscription.billing_interval,
              currentPeriodStart: subscription.current_period_start,
              currentPeriodEnd: subscription.current_period_end,
              cancelAtPeriodEnd: subscription.cancel_at_period_end,
              trialEnd: subscription.trial_end,
            }
          : {
              plan: "free",
              status: "inactive",
              currency: null,
              billingInterval: null,
              currentPeriodStart: null,
              currentPeriodEnd: null,
              cancelAtPeriodEnd: false,
              trialEnd: null,
            },

        usage: {
          leads: leads ?? 0,
          members: members ?? 0,
        },

        invoices,
        billingWarning,
        activeSubscriptionCount,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    console.error("Billing overview failed:", error);

    return NextResponse.json({ error: "Unable to load billing information." }, { status: 500 });
  }
}
