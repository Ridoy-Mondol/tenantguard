import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import Stripe from "stripe";

import { getStripe } from "@/lib/stripe/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { syncStripeSubscription } from "@/lib/stripe/sync-subscription";

export const runtime = "nodejs";

function getId(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object" && "id" in value && typeof value.id === "string") {
    return value.id;
  }

  return null;
}

interface InvoiceEventDetails {
  subscriptionId: string | null;
  invoiceId: string | null;
  billingReason: string | null;
  amountDue: number | null;
  currency: string | null;
}

function getInvoiceEventDetails(invoice: Record<string, unknown>): InvoiceEventDetails {
  const parent = invoice["parent"] as Record<string, unknown> | null | undefined;

  const subscriptionDetails = parent?.["subscription_details"] as
    Record<string, unknown> | undefined;

  const subscriptionId =
    getId(invoice["subscription"]) ?? getId(subscriptionDetails?.["subscription"]);

  const billingReason =
    typeof invoice["billing_reason"] === "string" ? invoice["billing_reason"] : null;

  const invoiceId = typeof invoice["id"] === "string" ? invoice["id"] : null;

  const amountDue = typeof invoice["amount_due"] === "number" ? invoice["amount_due"] : null;

  const currency =
    typeof invoice["currency"] === "string" ? invoice["currency"].toUpperCase() : null;

  return {
    subscriptionId,
    invoiceId,
    billingReason,
    amountDue,
    currency,
  };
}

async function processEvent(event: Stripe.Event): Promise<void> {
  const stripe = getStripe();

  const eventContext = {
    eventId: event.id,
    eventType: event.type,
  };

  // -------------------------------------------------------
  // Subscription lifecycle events
  // -------------------------------------------------------

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const eventSubscription = event.data.object as Stripe.Subscription;

    // Retrieve the latest subscription state from Stripe.
    const subscription = await stripe.subscriptions.retrieve(eventSubscription.id);

    await syncStripeSubscription(subscription, eventContext);

    return;
  }

  // -------------------------------------------------------
  // Checkout completed
  // -------------------------------------------------------

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    const subscriptionId = getId(session.subscription);

    if (subscriptionId) {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);

      await syncStripeSubscription(subscription, eventContext);
    }

    return;
  }

  // -------------------------------------------------------
  // Invoice payment events
  // -------------------------------------------------------

  if (event.type === "invoice.payment_succeeded" || event.type === "invoice.payment_failed") {
    const invoice = event.data.object as unknown as Record<string, unknown>;

    const details = getInvoiceEventDetails(invoice);

    if (!details.subscriptionId) {
      // Non-subscription invoices are outside this integration.
      return;
    }

    const subscription = await stripe.subscriptions.retrieve(details.subscriptionId);

    await syncStripeSubscription(subscription, {
      ...eventContext,
      invoiceBillingReason: details.billingReason,
      invoiceId: details.invoiceId,
      amountDue: details.amountDue,
      invoiceCurrency: details.currency,
    });
  }
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const webhookSecret = process.env["STRIPE_WEBHOOK_SECRET"];

  if (!signature || !webhookSecret) {
    return NextResponse.json({ error: "Webhook signature or secret is missing." }, { status: 400 });
  }

  let event: Stripe.Event;

  // -------------------------------------------------------
  // Verify Stripe signature
  // -------------------------------------------------------

  try {
    const rawBody = await request.text();

    event = getStripe().webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error);

    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  // -------------------------------------------------------
  // Claim webhook event
  // -------------------------------------------------------

  const claimToken = randomUUID();

  let claimResult: string | null;

  try {
    const { data, error } = await supabaseAdmin.rpc("claim_stripe_webhook_event", {
      _event_id: event.id,
      _event_type: event.type,
      _payload: event as unknown as Record<string, unknown>,
      _claim_token: claimToken,
    });

    if (error) {
      console.error("Unable to claim Stripe webhook event:", error);

      return NextResponse.json({ error: "Unable to claim webhook event." }, { status: 500 });
    }

    claimResult = data;
  } catch (error) {
    console.error("Stripe webhook event claiming failed:", error);

    return NextResponse.json({ error: "Unable to claim webhook event." }, { status: 500 });
  }

  if (claimResult === "processed") {
    return NextResponse.json({
      received: true,
      duplicate: true,
    });
  }

  if (claimResult === "busy") {
    return NextResponse.json(
      {
        received: false,
        retry: true,
        message: "This event is currently being processed.",
      },
      { status: 409 },
    );
  }

  if (claimResult !== "claimed") {
    console.error("Unexpected Stripe webhook claim result:", claimResult);

    return NextResponse.json({ error: "Unexpected webhook claim result." }, { status: 500 });
  }

  // -------------------------------------------------------
  // Process and complete webhook event
  // -------------------------------------------------------

  try {
    await processEvent(event);

    const { data: completedEvent, error: updateError } = await supabaseAdmin
      .from("stripe_webhook_events")
      .update({
        status: "processed",
        processed_at: new Date().toISOString(),
        processing_started_at: null,
        claim_token: null,
        last_error: null,
      })
      .eq("event_id", event.id)
      .eq("claim_token", claimToken)
      .eq("status", "processing")
      .select("id")
      .maybeSingle();

    if (updateError) {
      throw updateError;
    }

    if (!completedEvent) {
      throw new Error("Webhook processing lease was lost before completion.");
    }

    return NextResponse.json({
      received: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown webhook processing error.";

    console.error("Stripe webhook processing failed:", message);

    const { error: failureUpdateError } = await supabaseAdmin
      .from("stripe_webhook_events")
      .update({
        status: "failed",
        processing_started_at: null,
        claim_token: null,
        last_error: message.slice(0, 2000),
      })
      .eq("event_id", event.id)
      .eq("claim_token", claimToken)
      .eq("status", "processing");

    if (failureUpdateError) {
      console.error("Unable to record Stripe webhook failure:", failureUpdateError);
    }

    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
