import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";
import {
  processStripeWebhook,
  type StripeWebhookEvent,
} from "@/server/services/stripeWebhook";

/**
 * Build a minimal Stripe event fixture with a plan identifier embedded in the
 * subscription price.lookup_key — the convention we use to map Stripe prices
 * back to our PlanTier enum.
 */
function subscriptionEvent(
  type: "customer.subscription.created" | "customer.subscription.updated" | "customer.subscription.deleted",
  opts: { eventId?: string; stripeCustomerId: string; lookupKey: string }
): StripeWebhookEvent {
  return {
    id: opts.eventId ?? `evt_${randomUUID()}`,
    type,
    data: {
      object: {
        id: `sub_${randomUUID()}`,
        customer: opts.stripeCustomerId,
        items: {
          data: [
            {
              price: {
                lookup_key: opts.lookupKey,
              },
            },
          ],
        },
      },
    },
  };
}

describe("processStripeWebhook", () => {
  let userId: string;
  const stripeCustomerId = "cus_test123";

  beforeEach(async () => {
    await cleanDatabase();
    const user = await prisma.user.create({
      data: {
        clerkId: `clerk_${randomUUID()}`,
        email: `${randomUUID()}@example.com`,
        name: "Stripe Test User",
        stripeCustomerId,
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  it("subscription.created sets user.plan to the subscribed tier", async () => {
    const event = subscriptionEvent("customer.subscription.created", {
      stripeCustomerId,
      lookupKey: "starter",
    });

    const result = await processStripeWebhook(event);
    expect(result.processed).toBe(true);
    expect(result.action).toBe("subscription.created");

    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("starter");
  });

  it("subscription.updated changes the plan tier", async () => {
    // First subscribe to starter
    await processStripeWebhook(
      subscriptionEvent("customer.subscription.created", {
        stripeCustomerId,
        lookupKey: "starter",
      })
    );

    // Then upgrade to growth
    await processStripeWebhook(
      subscriptionEvent("customer.subscription.updated", {
        stripeCustomerId,
        lookupKey: "growth",
      })
    );

    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("growth");
  });

  it("subscription.deleted reverts user.plan to free", async () => {
    // Start on enterprise
    await processStripeWebhook(
      subscriptionEvent("customer.subscription.created", {
        stripeCustomerId,
        lookupKey: "enterprise",
      })
    );

    // Cancel
    await processStripeWebhook(
      subscriptionEvent("customer.subscription.deleted", {
        stripeCustomerId,
        lookupKey: "enterprise",
      })
    );

    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("free");
  });

  it("is idempotent — duplicate events are processed exactly once", async () => {
    const eventId = `evt_${randomUUID()}`;
    const event = subscriptionEvent("customer.subscription.created", {
      eventId,
      stripeCustomerId,
      lookupKey: "growth",
    });

    const first = await processStripeWebhook(event);
    expect(first.processed).toBe(true);

    // Same event sent again
    const second = await processStripeWebhook(event);
    expect(second.processed).toBe(false);  // was a duplicate
    expect(second.action).toBe("duplicate");

    // Exactly one StripeEvent row
    const count = await prisma.stripeEvent.count({ where: { id: eventId } });
    expect(count).toBe(1);

    // User is still on growth, not double-processed into something weird
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("growth");
  });

  it("unknown event types are a no-op (no throw, no DB mutation)", async () => {
    const event: StripeWebhookEvent = {
      id: `evt_${randomUUID()}`,
      type: "charge.dispute.closed",  // one we don't handle
      data: { object: {} },
    };

    const result = await processStripeWebhook(event);
    expect(result.processed).toBe(true);  // recorded as seen
    expect(result.action).toBe("ignored:charge.dispute.closed");

    // User unchanged
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("free");
  });

  it("records the event as processed even for unknown types (so retries don't loop)", async () => {
    const eventId = `evt_${randomUUID()}`;
    const event: StripeWebhookEvent = {
      id: eventId,
      type: "invoice.finalized",
      data: { object: {} },
    };

    await processStripeWebhook(event);

    const record = await prisma.stripeEvent.findUnique({ where: { id: eventId } });
    expect(record).not.toBeNull();
    expect(record?.type).toBe("invoice.finalized");
  });

  it("logs a record with the original type when processing succeeds", async () => {
    const eventId = `evt_${randomUUID()}`;
    const event = subscriptionEvent("customer.subscription.created", {
      eventId,
      stripeCustomerId,
      lookupKey: "starter",
    });

    await processStripeWebhook(event);

    const record = await prisma.stripeEvent.findUnique({ where: { id: eventId } });
    expect(record?.type).toBe("customer.subscription.created");
  });

  it("does not throw when the Stripe customer is unknown (user not found)", async () => {
    const event = subscriptionEvent("customer.subscription.created", {
      stripeCustomerId: "cus_unknown_to_us",
      lookupKey: "growth",
    });

    const result = await processStripeWebhook(event);
    expect(result.processed).toBe(true);
    expect(result.action).toBe("ignored:unknown-customer");
  });
});
