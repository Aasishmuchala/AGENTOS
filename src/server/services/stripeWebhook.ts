// Deep module — processes a verified Stripe webhook event and applies DB state.
// Signature verification happens in the Next.js route layer (Stripe SDK's job).
// This module assumes the event is genuine and focuses on idempotent routing.

import { prisma } from "@/lib/prisma";

// Narrow shape of a Stripe event — just what we need.
// Full Stripe.Event type would require the @stripe/stripe-node types package.
export type StripeWebhookEvent = {
  id: string;
  type: string;
  data: {
    object: Record<string, unknown>;
  };
};

export type WebhookResult = {
  processed: boolean;  // false if duplicate (already seen)
  action: string;      // e.g. "subscription.created" | "no-op" | "ignored:<type>"
};

type PlanTier = "free" | "starter" | "growth" | "enterprise";

const VALID_PLANS: PlanTier[] = ["free", "starter", "growth", "enterprise"];

function parsePlanFromSubscription(
  subscriptionObject: Record<string, unknown>
): PlanTier | null {
  const items = (subscriptionObject.items as { data?: Array<{ price?: { lookup_key?: string } }> })
    ?.data;
  const lookupKey = items?.[0]?.price?.lookup_key;
  if (lookupKey && VALID_PLANS.includes(lookupKey as PlanTier)) {
    return lookupKey as PlanTier;
  }
  return null;
}

function getCustomerId(subscriptionObject: Record<string, unknown>): string | null {
  const customer = subscriptionObject.customer;
  return typeof customer === "string" ? customer : null;
}

async function findUserByStripeCustomerId(stripeCustomerId: string) {
  return prisma.user.findFirst({ where: { stripeCustomerId } });
}

export async function processStripeWebhook(
  event: StripeWebhookEvent
): Promise<WebhookResult> {
  // Idempotency: atomically record the event ID. If it already exists,
  // the create throws P2002 (unique constraint) and we short-circuit.
  try {
    await prisma.stripeEvent.create({
      data: {
        id: event.id,
        type: event.type,
        payload: event.data as unknown as object,
      },
    });
  } catch (err) {
    // Unique constraint violation = already processed
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code: string }).code === "P2002"
    ) {
      return { processed: false, action: "duplicate" };
    }
    throw err;
  }

  // Route by event type
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const customerId = getCustomerId(event.data.object);
      const plan = parsePlanFromSubscription(event.data.object);
      if (!customerId || !plan) {
        return { processed: true, action: `ignored:${event.type}` };
      }
      const user = await findUserByStripeCustomerId(customerId);
      if (!user) {
        return { processed: true, action: "ignored:unknown-customer" };
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { plan },
      });
      return {
        processed: true,
        action:
          event.type === "customer.subscription.created"
            ? "subscription.created"
            : "subscription.updated",
      };
    }

    case "customer.subscription.deleted": {
      const customerId = getCustomerId(event.data.object);
      if (!customerId) {
        return { processed: true, action: `ignored:${event.type}` };
      }
      const user = await findUserByStripeCustomerId(customerId);
      if (!user) {
        return { processed: true, action: "ignored:unknown-customer" };
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { plan: "free" },
      });
      return { processed: true, action: "subscription.deleted" };
    }

    default:
      return { processed: true, action: `ignored:${event.type}` };
  }
}
