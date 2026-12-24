import "server-only";

import type Stripe from "stripe";

import { supabaseAdmin } from "@/lib/supabase/admin";

interface StripeEventContext {
  eventId: string;
  eventType: string;
  invoiceBillingReason?: string | null;
  invoiceId?: string | null;
  amountDue?: number | null;
  invoiceCurrency?: string | null;
}

function getId(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object" && "id" in value && typeof value.id === "string") {
    return value.id;
  }

  return null;
}

function unixToIso(value: number | null | undefined): string | null {
  return typeof value === "number" ? new Date(value * 1000).toISOString() : null;
}

export async function syncStripeSubscription(
  subscription: Stripe.Subscription,
  event?: StripeEventContext,
): Promise<void> {
  const customerId = getId(subscription.customer);
  const subscriptionId = subscription.id;

  const metadataOrganizationId =
    typeof subscription.metadata["organization_id"] === "string"
      ? subscription.metadata["organization_id"].trim() || null
      : null;

  if (!customerId || !subscriptionId) {
    throw new Error("Subscription is missing its customer or subscription ID.");
  }

  // Resolve existing customer and subscription mappings.
  // Never silently move a Stripe subscription between organizations.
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

  // Derive the current subscription state from Stripe.
  const status = subscription.status;

  const hasProAccess = status === "active" || status === "trialing" || status === "past_due";

  const firstItem = subscription.items.data[0];
  const price = firstItem?.price;

  const periodStart = firstItem?.current_period_start ?? null;
  const periodEnd = firstItem?.current_period_end ?? null;

  const currentPeriodStart = unixToIso(periodStart);
  const currentPeriodEnd = unixToIso(periodEnd);
  const endedAt = unixToIso(subscription.ended_at);

  const cancelAtPeriodEnd =
    subscription.cancel_at_period_end ||
    (typeof subscription.cancel_at === "number" &&
      periodEnd !== null &&
      subscription.cancel_at === periodEnd);

  const plan = hasProAccess ? "pro" : "free";

  const billingInterval =
    price?.recurring?.interval === "month" || price?.recurring?.interval === "year"
      ? price.recurring.interval
      : null;

  const currency = price?.currency?.toUpperCase() ?? null;

  const subscriptionData = {
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
    stripe_price_id: price?.id ?? null,
    plan,
    status,
    currency,
    billing_interval: billingInterval,
    current_period_start: currentPeriodStart,
    current_period_end: currentPeriodEnd,
    trial_start: unixToIso(subscription.trial_start),
    trial_end: unixToIso(subscription.trial_end),
    cancel_at_period_end: cancelAtPeriodEnd,
    canceled_at: unixToIso(subscription.canceled_at),
    ended_at: endedAt,
  };

  // Backward compatibility for existing callers that synchronize
  // subscriptions without supplying Stripe event context.
  //
  // Webhook callers use the atomic RPC below.
  if (!event) {
    const { error } = await supabaseAdmin.from("subscriptions").upsert(
      {
        organization_id: organizationId,
        ...subscriptionData,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "organization_id",
      },
    );

    if (error) {
      throw new Error(`Unable to synchronize Stripe subscription: ${error.message}`);
    }

    return;
  }

  if (!event.eventId || !event.eventType) {
    throw new Error("Stripe event context is missing its event ID or event type.");
  }

  // Subscription persistence and activity recording now happen
  // inside one PostgreSQL transaction with an organization row lock.
  const { error: syncError } = await supabaseAdmin.rpc("sync_stripe_subscription_and_activity", {
    _organization_id: organizationId,
    _subscription_data: subscriptionData,
    _event_id: event.eventId,
    _event_type: event.eventType,
    _invoice_id: event.invoiceId ?? null,
    _invoice_billing_reason: event.invoiceBillingReason ?? null,
    _amount_due: event.amountDue ?? null,
    _invoice_currency: event.invoiceCurrency ?? null,
  });

  if (syncError) {
    throw new Error(`Unable to synchronize Stripe subscription and activity: ${syncError.message}`);
  }
}