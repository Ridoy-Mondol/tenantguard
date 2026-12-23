import "server-only";

import Stripe from "stripe";

let stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (stripe) return stripe;

  const secretKey = process.env["STRIPE_SECRET_KEY"];

  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY environment variable.");
  }

  stripe = new Stripe(secretKey);

  return stripe;
}

export function getProMonthlyPriceId(): string {
  const priceId = process.env["STRIPE_PRO_MONTHLY_PRICE_ID"];

  if (!priceId) {
    throw new Error("Missing STRIPE_PRO_MONTHLY_PRICE_ID environment variable.");
  }

  return priceId;
}
