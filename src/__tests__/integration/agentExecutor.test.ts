import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { createTestCaller, createTestUser, seedAgents, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";
import { executeBountyWithAgent, type LLMProvider } from "@/server/services/agentExecutor";

describe("agentExecutor", () => {
  let founderId: string;
  let workspaceId: string;

  beforeEach(async () => {
    await cleanDatabase();
    await seedAgents();
    const user = await createTestUser();
    founderId = user.id;
    const caller = createTestCaller(founderId);
    const workspace = await caller.workspace.create({
      name: "Executor Test Biz",
      category: "saas",
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  async function setupAiBountyInProgress() {
    const caller = createTestCaller(founderId);
    const agents = await caller.agent.list({ category: "marketing" });
    await caller.agent.deploy({ workspaceId, agentId: agents[0].id });

    const bounty = await caller.bounty.create({
      workspaceId,
      title: "Write 3 tweets about AI",
      description: "Write 3 engaging tweets about AI agents in startups.",
      track: "ai",
      category: "marketing",
      deadline: new Date("2026-06-01").toISOString(),
      successCriteria: ["3 tweets", "under 280 chars each"],
    });
    return caller.bounty.publish({ id: bounty.id });
  }

  describe("execution", () => {
    it("runs the LLM with bounty context and submits the response as a deliverable", async () => {
      const bounty = await setupAiBountyInProgress();
      expect(bounty.status).toBe("in_progress");

      const llmResponse = "1. AI agents are the new interns.\n2. Stop hiring. Start deploying.\n3. Your next cofounder is a prompt.";
      const llm: LLMProvider = vi.fn().mockResolvedValue(llmResponse);

      await executeBountyWithAgent(bounty.id, llm);

      // LLM was called with a prompt containing the bounty context
      expect(llm).toHaveBeenCalledOnce();
      const callArgs = (llm as any).mock.calls[0][0];
      expect(callArgs.prompt).toContain("Write 3 engaging tweets");
      expect(callArgs.prompt).toContain("3 tweets");
      expect(callArgs.model).toBe("gpt-4o");

      // Deliverable was created with the response
      const deliverables = await prisma.deliverable.findMany({
        where: { bountyId: bounty.id },
      });
      expect(deliverables).toHaveLength(1);
      expect(deliverables[0].content).toBe(llmResponse);
      expect(deliverables[0].type).toBe("text");
    });

    it("transitions the bounty to submitted after execution", async () => {
      const bounty = await setupAiBountyInProgress();
      const llm: LLMProvider = vi.fn().mockResolvedValue("done");

      await executeBountyWithAgent(bounty.id, llm);

      const updated = await prisma.bounty.findUnique({ where: { id: bounty.id } });
      expect(updated?.status).toBe("submitted");
    });

    it("records an ai_usage payment for metering", async () => {
      const bounty = await setupAiBountyInProgress();
      const llm: LLMProvider = vi.fn().mockResolvedValue("output");

      const beforeCount = await prisma.payment.count({
        where: { userId: founderId, type: "ai_usage" },
      });

      await executeBountyWithAgent(bounty.id, llm);

      const afterCount = await prisma.payment.count({
        where: { userId: founderId, type: "ai_usage", status: "captured" },
      });
      expect(afterCount).toBe(beforeCount + 1);
    });

    it("rejects bounties without an assigned agent (defensive check against bad state)", async () => {
      const caller = createTestCaller(founderId);
      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Not assigned",
        description: "No agent deployed.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });
      // Simulate bad state: in_progress but no agent assigned
      await prisma.bounty.update({
        where: { id: bounty.id },
        data: { status: "in_progress" },
      });

      const llm: LLMProvider = vi.fn();

      await expect(
        executeBountyWithAgent(bounty.id, llm)
      ).rejects.toThrow("no assigned agent");
      expect(llm).not.toHaveBeenCalled();
    });

    it("rejects bounties not in in_progress status", async () => {
      const caller = createTestCaller(founderId);
      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Still draft",
        description: "Not published yet.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });

      const llm: LLMProvider = vi.fn();
      await expect(
        executeBountyWithAgent(bounty.id, llm)
      ).rejects.toThrow("not in in_progress");
    });

    it("uses the correct model based on agent provider config", async () => {
      // Deploy an engineering agent (Claude-backed)
      const caller = createTestCaller(founderId);
      const engAgents = await caller.agent.list({ category: "engineering" });
      await caller.agent.deploy({ workspaceId, agentId: engAgents[0].id });

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write a unit test",
        description: "Write a test for the add() function.",
        track: "ai",
        category: "engineering",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["pass when x+y=z"],
      });
      const published = await caller.bounty.publish({ id: bounty.id });
      expect(published.assignedTo).toBe(engAgents[0].id);

      const llm: LLMProvider = vi.fn().mockResolvedValue("test code");
      await executeBountyWithAgent(published.id, llm);

      const callArgs = (llm as any).mock.calls[0][0];
      expect(callArgs.model).toBe("claude-sonnet-4-20250514");
    });
  });
});
