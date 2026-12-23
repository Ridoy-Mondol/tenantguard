import { NextResponse } from "next/server";

import { getProMonthlyPriceId, getStripe } from "@/lib/stripe/server";
import { requireOrganizationAdmin } from "@/lib/stripe/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const BLOCKING_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "incomplete",
  "paused",
]);

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const organizationId = body?.organizationId;

    if (typeof organizationId !== "string") {
      return NextResponse.json({ error: "Organization ID is required." }, { status: 400 });
    }

    const auth = await requireOrganizationAdmin(organizationId);

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const stripe = getStripe();

    const { data: existing, error: subscriptionError } = await supabaseAdmin
      .from("subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status")
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (subscriptionError) {
      console.error("Subscription lookup failed:", subscriptionError);

      return NextResponse.json({ error: "Unable to load subscription." }, { status: 500 });
    }

    let customerId = existing?.stripe_customer_id ?? null;

    // If a subscription ID is already saved, do not allow a second
    // Checkout based only on potentially stale database status.
    if (existing?.stripe_subscription_id) {
      const savedSubscription = await stripe.subscriptions.retrieve(
        existing.stripe_subscription_id,
      );

      if (BLOCKING_STATUSES.has(savedSubscription.status)) {
        return NextResponse.json(
          {
            error:
              "This organization already has a Stripe subscription. Use Manage subscription instead.",
          },
          { status: 409 },
        );
      }
    }

    if (customerId) {
      const customer = await stripe.customers.retrieve(customerId);

      if (customer.deleted) {
        customerId = null;
      }
    }

    if (customerId) {
      // Check Stripe directly. The Supabase subscription ID may be null
      // when a webhook was missed, but Stripe may already have a paid
      // subscription for this customer.
      const result = await stripe.subscriptions.list({
        customer: customerId,
        status: "all",
        limit: 100,
      });

      const existingStripeSubscriptions = result.data.filter((item) =>
        BLOCKING_STATUSES.has(item.status),
      );

      if (existingStripeSubscriptions.length > 0) {
        return NextResponse.json(
          {
            error:
              existingStripeSubscriptions.length > 1
                ? "Multiple existing Stripe subscriptions were found for this organization. No new Checkout session was created. Use Manage subscription to review them."
                : "This organization already has a Stripe subscription. Use Manage subscription instead.",
          },
          { status: 409 },
        );
      }
    }

    if (!customerId) {
      const customer = await stripe.customers.create({
        name: auth.organization.name,
        ...(auth.user.email ? { email: auth.user.email } : {}),
        metadata: {
          organization_id: organizationId,
        },
      });

      customerId = customer.id;

      const { error: saveCustomerError } = await supabaseAdmin.from("subscriptions").upsert(
        {
          organization_id: organizationId,
          stripe_customer_id: customerId,
          stripe_subscription_id: null,
          stripe_price_id: null,
          plan: "free",
          status: "inactive",
          currency: null,
          billing_interval: null,
          current_period_start: null,
          current_period_end: null,
          trial_start: null,
          trial_end: null,
          cancel_at_period_end: false,
          canceled_at: null,
          ended_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "organization_id" },
      );

      if (saveCustomerError) {
        console.error("Saving Stripe customer failed:", saveCustomerError);

        return NextResponse.json(
          { error: "Unable to prepare billing for this organization." },
          { status: 500 },
        );
      }
    }

    const origin = new URL(request.url).origin;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: organizationId,
      line_items: [
        {
          price: getProMonthlyPriceId(),
          quantity: 1,
        },
      ],
      metadata: {
        organization_id: organizationId,
      },
      subscription_data: {
        metadata: {
          organization_id: organizationId,
        },
      },
      success_url: `${origin}/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/billing?checkout=cancelled`,
    });

    if (!session.url) {
      return NextResponse.json({ error: "Stripe did not return a Checkout URL." }, { status: 502 });
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Stripe Checkout creation failed:", error);

    return NextResponse.json({ error: "Unable to start Stripe Checkout." }, { status: 500 });
  }
}
