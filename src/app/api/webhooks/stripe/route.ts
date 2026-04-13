// Next.js Route Handler for Stripe webhooks.
//
// Boundary responsibilities:
//   1. Read the raw request body (signature verification requires unmodified bytes).
//   2. Verify the `stripe-signature` header against STRIPE_WEBHOOK_SECRET.
//   3. Hand the verified event to the deep module (`processStripeWebhook`).
//   4. Map handler results to HTTP responses.
//
// All business/idempotency logic lives in `@/server/services/stripeWebhook`.
// This file intentionally contains no conditional branching on event types.

import Stripe from "stripe";
import {
  processStripeWebhook,
  type StripeWebhookEvent,
} from "@/server/services/stripeWebhook";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "sk_unused_for_webhook_verify", {
  // Webhook verification only uses crypto — api client is never called.
  apiVersion: "2025-09-30.clover" as Stripe.LatestApiVersion,
});

export async function POST(req: Request): Promise<Response> {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return Response.json({ error: "missing stripe-signature header" }, { status: 400 });
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    // Misconfiguration — fail loud on the server, but don't 2xx Stripe.
    return Response.json({ error: "webhook secret not configured" }, { status: 500 });
  }

  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch {
    return Response.json({ error: "invalid signature" }, { status: 400 });
  }

  try {
    const result = await processStripeWebhook(event as unknown as StripeWebhookEvent);
    return Response.json(
      { received: true, action: result.processed ? result.action : "duplicate" },
      { status: 200 }
    );
  } catch (err) {
    console.error("stripe webhook handler failed", err);
    return Response.json({ error: "handler failure" }, { status: 500 });
  }
}
