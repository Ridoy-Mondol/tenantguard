import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe/server";
import { requireOrganizationAdmin } from "@/lib/stripe/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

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

    const { data: subscription, error } = await supabaseAdmin
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (error) {
      console.error("Customer lookup failed:", error);

      return NextResponse.json({ error: "Unable to load billing information." }, { status: 500 });
    }

    if (!subscription?.stripe_customer_id) {
      return NextResponse.json(
        {
          error: "No Stripe customer exists for this organization yet.",
        },
        { status: 404 },
      );
    }

    const stripe = getStripe();
    const origin = new URL(request.url).origin;

    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripe_customer_id,
      return_url: `${origin}/billing?portal=returned`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Stripe Portal session creation failed:", error);

    return NextResponse.json({ error: "Unable to open the billing portal." }, { status: 500 });
  }
}

