import "server-only";

import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getId(value: unknown): string | null {
  if (typeof value === "string") return value;

  if (value && typeof value === "object" && "id" in value && typeof value.id === "string") {
    return value.id;
  }

  return null;
}

function unixToIso(value: number | null | undefined): string | null {
  return typeof value === "number" ? new Date(value * 1000).toISOString() : null;
}

export async function syncStripeSubscription(subscription: Stripe.Subscription): Promise<void> {
  const customerId = getId(subscription.customer);
  const subscriptionId = subscription.id;

  const metadataOrganizationId =
    typeof subscription.metadata["organization_id"] === "string"
      ? subscription.metadata["organization_id"].trim() || null
      : null;

  if (!customerId || !subscriptionId) {
    throw new Error("Subscription is missing its customer or subscription ID.");
  }

  // Resolve both existing mappings. A Stripe customer or subscription
  // must never silently move between organizations.
  const [
    { data: customerMapping, error: customerMappingError },
    { data: subscriptionMapping, error: subscriptionMappingError },
  ] = await Promise.all([
    supabaseAdmin
      .from("subscriptions")
      .select("organization_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle(),

    supabaseAdmin
      .from("subscriptions")
      .select("organization_id")
      .eq("stripe_subscription_id", subscriptionId)
      .maybeSingle(),
  ]);

  if (customerMappingError) {
    throw customerMappingError;
  }

  if (subscriptionMappingError) {
    throw subscriptionMappingError;
  }

  const customerOrganizationId = customerMapping?.organization_id ?? null;

  const subscriptionOrganizationId = subscriptionMapping?.organization_id ?? null;

  if (
    customerOrganizationId &&
    subscriptionOrganizationId &&
    customerOrganizationId !== subscriptionOrganizationId
  ) {
    throw new Error("Stripe customer and subscription are mapped to different organizations.");
  }

  if (
    metadataOrganizationId &&
    customerOrganizationId &&
    metadataOrganizationId !== customerOrganizationId
  ) {
    throw new Error("Stripe subscription metadata does not match its customer organization.");
  }

  if (
    metadataOrganizationId &&
    subscriptionOrganizationId &&
    metadataOrganizationId !== subscriptionOrganizationId
  ) {
    throw new Error(
      "Stripe subscription metadata does not match its existing organization mapping.",
    );
  }

  const organizationId =
    customerOrganizationId ?? subscriptionOrganizationId ?? metadataOrganizationId;

  if (!organizationId) {
    throw new Error("Subscription is missing its organization mapping.");
  }

  const status = subscription.status;

  const hasProAccess = status === "active" || status === "trialing" || status === "past_due";

  const firstItem = subscription.items.data[0];
  const price = firstItem?.price;

  const periodStart = firstItem?.current_period_start ?? null;
  const periodEnd = firstItem?.current_period_end ?? null;

  const cancelAtPeriodEnd =
    subscription.cancel_at_period_end ||
    (typeof subscription.cancel_at === "number" &&
      periodEnd !== null &&
      subscription.cancel_at === periodEnd);

  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      organization_id: organizationId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
      stripe_price_id: price?.id ?? null,
      plan: hasProAccess ? "pro" : "free",
      status,
      currency: price?.currency?.toUpperCase() ?? null,
      billing_interval:
        price?.recurring?.interval === "month" || price?.recurring?.interval === "year"
          ? price.recurring.interval
          : null,
      current_period_start: unixToIso(periodStart),
      current_period_end: unixToIso(periodEnd),
      trial_start: unixToIso(subscription.trial_start),
      trial_end: unixToIso(subscription.trial_end),
      cancel_at_period_end: cancelAtPeriodEnd,
      canceled_at: unixToIso(subscription.canceled_at),
      ended_at: unixToIso(subscription.ended_at),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" },
  );

  if (error) {
    throw error;
  }
}
