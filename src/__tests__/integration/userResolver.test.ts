import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";
import { resolveClerkUser } from "@/server/services/userResolver";

describe("resolveClerkUser", () => {
  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  it("creates a User record on first-seen Clerk ID", async () => {
    const before = await prisma.user.count();
    expect(before).toBe(0);

    const user = await resolveClerkUser({
      clerkId: "clerk_abc123",
      email: "jane@example.com",
      name: "Jane Founder",
    });

    expect(user.id).toBeDefined();
    expect(user.clerkId).toBe("clerk_abc123");
    expect(user.email).toBe("jane@example.com");
    expect(user.name).toBe("Jane Founder");

    const after = await prisma.user.count();
    expect(after).toBe(1);
  });

  it("returns the existing User for a known Clerk ID (no duplicate)", async () => {
    const first = await resolveClerkUser({
      clerkId: "clerk_same",
      email: "same@example.com",
      name: "Same Person",
    });

    const second = await resolveClerkUser({
      clerkId: "clerk_same",
      email: "same@example.com",
      name: "Same Person",
    });

    expect(second.id).toBe(first.id);
    const count = await prisma.user.count();
    expect(count).toBe(1);
  });

  it("updates email when Clerk reports a new email for an existing Clerk ID", async () => {
    const initial = await resolveClerkUser({
      clerkId: "clerk_email_change",
      email: "old@example.com",
      name: "Stable Name",
    });

    const updated = await resolveClerkUser({
      clerkId: "clerk_email_change",
      email: "new@example.com",
      name: "Stable Name",
    });

    expect(updated.id).toBe(initial.id);
    expect(updated.email).toBe("new@example.com");

    const fromDb = await prisma.user.findUnique({ where: { id: initial.id } });
    expect(fromDb?.email).toBe("new@example.com");
  });

  it("updates name when Clerk reports a new name for an existing Clerk ID", async () => {
    const initial = await resolveClerkUser({
      clerkId: "clerk_name_change",
      email: "stable@example.com",
      name: "Old Name",
    });

    const updated = await resolveClerkUser({
      clerkId: "clerk_name_change",
      email: "stable@example.com",
      name: "New Name",
    });

    expect(updated.id).toBe(initial.id);
    expect(updated.name).toBe("New Name");
  });

  it("is idempotent under concurrent first-seen requests (exactly one User)", async () => {
    // Fire 5 concurrent resolves for the same Clerk ID
    const results = await Promise.all(
      Array.from({ length: 5 }).map(() =>
        resolveClerkUser({
          clerkId: "clerk_concurrent",
          email: "concurrent@example.com",
          name: "Concurrent User",
        })
      )
    );

    // All 5 should return the same User ID
    const ids = new Set(results.map((r) => r.id));
    expect(ids.size).toBe(1);

    // DB should have exactly one row
    const count = await prisma.user.count({
      where: { clerkId: "clerk_concurrent" },
    });
    expect(count).toBe(1);
  });
});
