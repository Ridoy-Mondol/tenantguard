import { NextResponse } from "next/server";

import { getStripe } from "@/lib/stripe/server";
import { requireOrganizationAdmin } from "@/lib/stripe/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { syncStripeSubscription } from "@/lib/stripe/sync-subscription";

export const runtime = "nodejs";

const ACCESS_STATUSES = new Set<string>(["active", "trialing", "past_due"]);

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);

    if (
      typeof body !== "object" ||
      body === null ||
      !("organizationId" in body) ||
      typeof body.organizationId !== "string" ||
      !body.organizationId
    ) {
      return NextResponse.json({ error: "Organization ID is required." }, { status: 400 });
    }

    const organizationId = body.organizationId;

    const auth = await requireOrganizationAdmin(organizationId);

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { data: subscription, error: subscriptionError } = await supabaseAdmin
      .from("subscriptions")
      .select("stripe_subscription_id, stripe_customer_id")
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (subscriptionError) {
      console.error("Downgrade subscription lookup failed:", subscriptionError);

      return NextResponse.json(
        { error: "Unable to load the organization's subscription." },
        { status: 500 },
      );
    }

    const subscriptionId = subscription?.stripe_subscription_id;
    const customerId = subscription?.stripe_customer_id;

    if (!subscriptionId || !customerId) {
      return NextResponse.json(
        { error: "No active Stripe subscription was found for this organization." },
        { status: 409 },
      );
    }

    const stripe = getStripe();

    const liveSubscription = await stripe.subscriptions.retrieve(subscriptionId);

    const liveCustomerId =
      typeof liveSubscription.customer === "string"
        ? liveSubscription.customer
        : liveSubscription.customer.id;

    if (liveCustomerId !== customerId) {
      return NextResponse.json(
        { error: "The Stripe subscription does not match this organization's billing customer." },
        { status: 403 },
      );
    }

    const metadataOrganizationId = liveSubscription.metadata["organization_id"];

    if (metadataOrganizationId && metadataOrganizationId !== organizationId) {
      return NextResponse.json(
        { error: "The Stripe subscription belongs to another organization." },
        { status: 403 },
      );
    }

    if (!ACCESS_STATUSES.has(liveSubscription.status)) {
      return NextResponse.json(
        { error: "This subscription cannot be downgraded because it is not active." },
        { status: 409 },
      );
    }

    // Do not schedule a downgrade if multiple active subscriptions exist.
    const customerSubscriptions = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 100,
    });

    const activeSubscriptions = customerSubscriptions.data.filter((item) =>
      ACCESS_STATUSES.has(item.status),
    );

    if (activeSubscriptions.length !== 1 || activeSubscriptions[0]?.id !== subscriptionId) {
      return NextResponse.json(
        {
          error:
            "Multiple active subscriptions or an unexpected subscription were found. Please resolve the billing account before downgrading.",
        },
        { status: 409 },
      );
    }

    if (liveSubscription.cancel_at_period_end) {
      await syncStripeSubscription(liveSubscription);

      return NextResponse.json({
        success: true,
        alreadyScheduled: true,
        currentPeriodEnd: liveSubscription.items.data[0]?.current_period_end ?? null,
      });
    }

    const updatedSubscription = await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });

    await syncStripeSubscription(updatedSubscription);

    return NextResponse.json({
      success: true,
      alreadyScheduled: false,
      currentPeriodEnd: updatedSubscription.items.data[0]?.current_period_end ?? null,
    });
  } catch (error) {
    console.error("Subscription downgrade failed:", error);

    return NextResponse.json(
      { error: "Unable to schedule the downgrade. Please try again." },
      { status: 500 },
    );
  }
}
