import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { randomUUID } from "crypto";
import Stripe from "stripe";
import { cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";
import { POST } from "@/app/api/webhooks/stripe/route";

/**
 * Exercises the HTTP boundary for Stripe webhooks. The business logic lives in
 * `processStripeWebhook` and is covered by its own integration tests; this file
 * only verifies the route layer: raw body read, signature verification, error
 * mapping, and response shape. Signature verification runs for REAL against a
 * fixed test secret — it's the whole point of this adapter existing.
 */

const TEST_SECRET = process.env.STRIPE_WEBHOOK_SECRET!;
// We don't make real network calls — just need Stripe() to access the webhooks helper.
const stripe = new Stripe("sk_test_dummy_never_used", { apiVersion: "2025-09-30.clover" as Stripe.LatestApiVersion });

function buildSubscriptionEvent(opts: {
  eventId?: string;
  type: "customer.subscription.created" | "customer.subscription.updated" | "customer.subscription.deleted";
  stripeCustomerId: string;
  lookupKey: string;
}): Record<string, unknown> {
  return {
    id: opts.eventId ?? `evt_${randomUUID()}`,
    object: "event",
    type: opts.type,
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    api_version: "2024-06-20",
    data: {
      object: {
        id: `sub_${randomUUID()}`,
        object: "subscription",
        customer: opts.stripeCustomerId,
        items: {
          data: [{ price: { lookup_key: opts.lookupKey } }],
        },
      },
    },
  };
}

function signedRequest(payload: unknown, opts?: { secret?: string; noSignature?: boolean }) {
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (!opts?.noSignature) {
    const timestamp = Math.floor(Date.now() / 1000);
    headers["stripe-signature"] = stripe.webhooks.generateTestHeaderString({
      payload: body,
      secret: opts?.secret ?? TEST_SECRET,
      timestamp,
    });
  }
  return new Request("http://localhost/api/webhooks/stripe", {
    method: "POST",
    headers,
    body,
  });
}

describe("POST /api/webhooks/stripe", () => {
  const stripeCustomerId = "cus_route_test";
  let userId: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await prisma.user.create({
      data: {
        clerkId: `clerk_${randomUUID()}`,
        email: `${randomUUID()}@example.com`,
        name: "Route Test User",
        stripeCustomerId,
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  it("valid signature + known event → 200 and DB is updated", async () => {
    const event = buildSubscriptionEvent({
      type: "customer.subscription.created",
      stripeCustomerId,
      lookupKey: "growth",
    });

    const res = await POST(signedRequest(event));

    expect(res.status).toBe(200);
    const body = (await res.json()) as { received: boolean; action: string };
    expect(body.received).toBe(true);
    expect(body.action).toBe("subscription.created");

    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("growth");
  });

  it("invalid signature → 400 and DB is not mutated", async () => {
    const event = buildSubscriptionEvent({
      type: "customer.subscription.created",
      stripeCustomerId,
      lookupKey: "growth",
    });
    // Sign with the wrong secret so Stripe's verifier rejects it.
    const req = signedRequest(event, { secret: "whsec_wrong_secret" });

    const res = await POST(req);

    expect(res.status).toBe(400);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("free");
    const events = await prisma.stripeEvent.count();
    expect(events).toBe(0);
  });

  it("missing stripe-signature header → 400", async () => {
    const event = buildSubscriptionEvent({
      type: "customer.subscription.created",
      stripeCustomerId,
      lookupKey: "starter",
    });
    const req = signedRequest(event, { noSignature: true });

    const res = await POST(req);

    expect(res.status).toBe(400);
    const events = await prisma.stripeEvent.count();
    expect(events).toBe(0);
  });

  it("duplicate event (Stripe retry) → 200 with action 'duplicate'", async () => {
    const event = buildSubscriptionEvent({
      type: "customer.subscription.created",
      stripeCustomerId,
      lookupKey: "enterprise",
    });

    const first = await POST(signedRequest(event));
    expect(first.status).toBe(200);

    // Replay the identical event — Stripe does this on delivery retry.
    const second = await POST(signedRequest(event));
    expect(second.status).toBe(200);
    const body = (await second.json()) as { received: boolean; action: string };
    expect(body.received).toBe(true);
    expect(body.action).toBe("duplicate");

    // User unchanged between replays
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.plan).toBe("enterprise");
  });

  it("unknown event type → 200 with ignored:<type>", async () => {
    const unknownEvent = {
      id: `evt_${randomUUID()}`,
      object: "event",
      type: "charge.dispute.closed",
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      api_version: "2024-06-20",
      data: { object: {} },
    };

    const res = await POST(signedRequest(unknownEvent));

    expect(res.status).toBe(200);
    const body = (await res.json()) as { received: boolean; action: string };
    expect(body.received).toBe(true);
    expect(body.action).toBe("ignored:charge.dispute.closed");
  });

  it("handler failure → 500 and does not swallow the error silently", async () => {
    // Force the handler to throw by disconnecting prisma mid-request. We
    // simulate this by sending an event that will pass signature verification
    // but cause a DB error downstream. Closing the prisma client is too
    // invasive for one test; instead we use a payload whose 'customer' is
    // non-string (a shape processStripeWebhook guards, but we want to assert
    // that IF the deep module throws, the route maps to 500 rather than 2xx).
    //
    // We trigger a real throw by passing an event.id longer than the DB column
    // can hold. StripeEvent.id is the unique PK (Stripe's event id is bounded,
    // but we have no length constraint in our schema — so instead mock via a
    // guaranteed throw: pass an event where data.object.customer is a number
    // that breaks prisma's stripeCustomerId lookup? No — that won't throw.
    //
    // Cleanest: temporarily break the StripeEvent table with a duplicate PK
    // insert race. Simpler: stub prisma.stripeEvent.create to throw once.
    const original = prisma.stripeEvent.create;
    (prisma.stripeEvent as unknown as { create: typeof original }).create =
      (async () => {
        throw new Error("simulated DB outage");
      }) as typeof original;

    try {
      const event = buildSubscriptionEvent({
        type: "customer.subscription.created",
        stripeCustomerId,
        lookupKey: "starter",
      });
      const res = await POST(signedRequest(event));
      expect(res.status).toBe(500);
    } finally {
      (prisma.stripeEvent as unknown as { create: typeof original }).create = original;
    }
  });
});
