import { randomUUID } from "crypto";
import { appRouter } from "@/server/routers";
import { createContext } from "@/server/trpc";
import { prisma } from "@/lib/prisma";
import type { LLMProvider } from "@/server/services/agentExecutor";

/**
 * Create a tRPC caller for testing.
 * Pass userId to simulate an authenticated user.
 * Pass llm to inject a mocked LLMProvider (used by goal.decompose, etc.).
 */
export function createTestCaller(
  userId?: string,
  overrides?: { llm?: LLMProvider }
) {
  const ctx = createContext({
    prisma,
    userId: userId ?? null,
    llm: overrides?.llm,
  });
  return appRouter.createCaller(ctx);
}

/**
 * Clean all test data between tests.
 */
export async function cleanDatabase() {
  await prisma.$transaction([
    prisma.stripeEvent.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.review.deleteMany(),
    prisma.claim.deleteMany(),
    prisma.knowledgeItem.deleteMany(),
    prisma.goal.deleteMany(),
    prisma.deliverable.deleteMany(),
    prisma.bounty.deleteMany(),
    prisma.agentInstance.deleteMany(),
    prisma.agent.deleteMany(),
    prisma.workspace.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

/**
 * Seed the 4 pre-built AI agents into the database.
 */
export async function seedAgents() {
  const agents = [
    {
      name: "Content Writer",
      description: "Blog posts, social media content, email campaigns, ad copy.",
      category: "marketing" as const,
      provider: "openai" as const,
      modelConfig: { model: "gpt-4o", temperature: 0.7 },
      capabilities: ["blog_post", "social_media", "email_campaign", "ad_copy"],
    },
    {
      name: "Code Assistant",
      description: "Code generation, bug analysis, documentation, test writing.",
      category: "engineering" as const,
      provider: "anthropic" as const,
      modelConfig: { model: "claude-sonnet-4-20250514", temperature: 0.3 },
      capabilities: ["code_generation", "bug_analysis", "documentation", "test_writing"],
    },
    {
      name: "Research Analyst",
      description: "Market research, competitor analysis, data compilation, reports.",
      category: "operations" as const,
      provider: "openai" as const,
      modelConfig: { model: "gpt-4o", temperature: 0.5 },
      capabilities: ["market_research", "competitor_analysis", "report_generation"],
    },
    {
      name: "Data Processor",
      description: "Spreadsheet processing, data entry, data transformation.",
      category: "operations" as const,
      provider: "openai" as const,
      modelConfig: { model: "gpt-4o", temperature: 0.2 },
      capabilities: ["data_entry", "spreadsheet_processing", "data_transformation"],
    },
  ];

  return Promise.all(agents.map((a) => prisma.agent.create({ data: a })));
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
