import { randomUUID } from "crypto";
import { appRouter } from "@/server/routers";
import { createContext } from "@/server/trpc";
import { prisma } from "@/lib/prisma";

/**
 * Create a tRPC caller for testing.
 * Pass userId to simulate an authenticated user.
 */
export function createTestCaller(userId?: string) {
  const ctx = createContext({ prisma, userId: userId ?? null });
  return appRouter.createCaller(ctx);
}

/**
 * Clean all test data between tests.
 */
export async function cleanDatabase() {
  await prisma.$transaction([
    prisma.review.deleteMany(),
    prisma.deliverable.deleteMany(),
    prisma.bounty.deleteMany(),
    prisma.workspace.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

/**
 * Create a test user directly in the database.
 */
/**
 * Create a bounty at a specific status via the tRPC procedures.
 * Walks through the state machine to reach the target status.
 */
export async function createBountyAtStatus(
  caller: ReturnType<typeof createTestCaller>,
  workspaceId: string,
  status: "draft" | "published" | "in_progress",
  overrides?: { track?: "ai" | "human"; budget?: number }
) {
  const bounty = await caller.bounty.create({
    workspaceId,
    title: `Test bounty ${randomUUID().slice(0, 8)}`,
    description: "Test description",
    track: overrides?.track ?? "ai",
    category: "marketing",
    budget: overrides?.budget,
    deadline: new Date("2026-06-01").toISOString(),
    successCriteria: ["Done"],
  });

  if (status === "draft") return bounty;

  const published = await caller.bounty.publish({ id: bounty.id });
  if (status === "published") return published;

  // For in_progress, we need to update directly since we don't have
  // the claim/assign flow yet
  const inProgress = await prisma.bounty.update({
    where: { id: bounty.id },
    data: { status: "in_progress" },
  });
  return inProgress;
}

export async function createTestUser(overrides?: {
  clerkId?: string;
  email?: string;
  name?: string;
  role?: "founder" | "freelancer" | "admin";
}) {
  return prisma.user.create({
    data: {
      clerkId: overrides?.clerkId ?? `clerk_test_${randomUUID()}`,
      email: overrides?.email ?? `test_${randomUUID()}@example.com`,
      name: overrides?.name ?? "Test User",
      role: overrides?.role ?? "founder",
    },
  });
}
