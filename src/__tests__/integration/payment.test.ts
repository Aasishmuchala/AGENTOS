import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { createTestCaller, createTestUser, seedAgents, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";

const PLAN_LIMITS: Record<string, number> = {
  free: 5,
  starter: 50,
  growth: 300,
  enterprise: Infinity,
};

describe("payment", () => {
  let founderId: string;
  let workspaceId: string;

  beforeEach(async () => {
    await cleanDatabase();
    const founder = await createTestUser({ role: "founder" });
    founderId = founder.id;
    const caller = createTestCaller(founderId);
    const workspace = await caller.workspace.create({
      name: "Payment Test Biz",
      category: "saas",
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe("getUsage", () => {
    it("returns zero usage for a new workspace", async () => {
      const caller = createTestCaller(founderId);

      const usage = await caller.payment.getUsage({ workspaceId });

      expect(usage.aiTasksUsed).toBe(0);
      expect(usage.aiTasksLimit).toBe(PLAN_LIMITS.free);
      expect(usage.plan).toBe("free");
    });

    it("counts completed AI bounties as usage", async () => {
      const caller = createTestCaller(founderId);

      // Record some AI usage directly
      await prisma.payment.create({
        data: {
          userId: founderId,
          bountyId: null,
          type: "ai_usage",
          amount: 0,
          status: "captured",
        },
      });
      await prisma.payment.create({
        data: {
          userId: founderId,
          bountyId: null,
          type: "ai_usage",
          amount: 0,
          status: "captured",
        },
      });

      const usage = await caller.payment.getUsage({ workspaceId });
      expect(usage.aiTasksUsed).toBe(2);
    });
  });

  describe("getFinancials", () => {
    it("returns financial summary for a workspace", async () => {
      const caller = createTestCaller(founderId);

      const financials = await caller.payment.getFinancials({ workspaceId });

      expect(financials.totalSpend).toBe("0");
      expect(financials.aiSpend).toBe("0");
      expect(financials.humanSpend).toBe("0");
      expect(financials.bountyCount).toBe(0);
      expect(financials.completedCount).toBe(0);
    });

    it("tracks spend across AI and human bounties", async () => {
      const caller = createTestCaller(founderId);

      // Simulate payments
      await prisma.payment.create({
        data: {
          userId: founderId,
          type: "ai_usage",
          amount: 0.50,
          status: "captured",
        },
      });
      await prisma.payment.create({
        data: {
          userId: founderId,
          type: "escrow",
          amount: 500,
          status: "captured",
        },
      });

      const financials = await caller.payment.getFinancials({ workspaceId });
      expect(Number(financials.totalSpend)).toBe(500.50);
      expect(Number(financials.aiSpend)).toBe(0.50);
      expect(Number(financials.humanSpend)).toBe(500);
    });

    it("rejects access from non-owner", async () => {
      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.payment.getFinancials({ workspaceId })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("plan limit enforcement", () => {
    it("blocks AI bounty publish when plan limit is reached", async () => {
      const caller = createTestCaller(founderId);

      // Seed agents and deploy
      const agents = await seedAgents();
      const writer = agents.find((a) => a.name === "Content Writer")!;
      await caller.agent.deploy({ workspaceId, agentId: writer.id });

      // Fill up free plan limit (5 tasks)
      for (let i = 0; i < 5; i++) {
        await prisma.payment.create({
          data: {
            userId: founderId,
            type: "ai_usage",
            amount: 0,
            status: "captured",
          },
        });
      }

      // Now try to publish an AI bounty — should be blocked
      const bounty = await caller.bounty.create({
        workspaceId,
        title: "One too many",
        description: "Should be blocked.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });

      await expect(
        caller.bounty.publish({ id: bounty.id })
      ).rejects.toThrow("AI task limit reached");
    });

    it("allows publish when under the limit", async () => {
      const caller = createTestCaller(founderId);

      const agents = await seedAgents();
      const writer = agents.find((a) => a.name === "Content Writer")!;
      await caller.agent.deploy({ workspaceId, agentId: writer.id });

      // Only 3 tasks used out of 5
      for (let i = 0; i < 3; i++) {
        await prisma.payment.create({
          data: {
            userId: founderId,
            type: "ai_usage",
            amount: 0,
            status: "captured",
          },
        });
      }

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Under limit",
        description: "Should work.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });

      const published = await caller.bounty.publish({ id: bounty.id });
      expect(published.status).toBe("in_progress");
    });
  });
});
