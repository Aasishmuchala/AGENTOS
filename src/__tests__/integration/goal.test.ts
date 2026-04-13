import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { createTestCaller, createTestUser, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";
import { decomposeGoal } from "@/server/services/goalDecomposer";
import type { LLMProvider } from "@/server/services/agentExecutor";

/**
 * Canonical LLM response shape. The decomposer prompts the LLM to respond
 * with JSON in this schema, wrapped in ```json fences or bare.
 */
const LANDING_PAGE_RESPONSE = JSON.stringify({
  bounties: [
    {
      title: "Market research",
      description: "Research 3-5 competitor landing pages and synthesize learnings.",
      track: "ai",
      category: "marketing",
      estimatedDays: 1,
      successCriteria: ["3+ competitors analyzed", "Written brief"],
    },
    {
      title: "Copywriting",
      description: "Write headline, subhead, 3 feature sections, and CTA.",
      track: "ai",
      category: "marketing",
      estimatedDays: 2,
      successCriteria: ["Headline under 10 words", "3 benefit sections"],
    },
    {
      title: "Visual design",
      description: "Design a modern, conversion-optimized landing page.",
      track: "human",
      category: "design",
      budget: 600,
      estimatedDays: 5,
      successCriteria: ["Figma file", "Mobile + desktop"],
    },
  ],
});

describe("goal", () => {
  let userId: string;
  let workspaceId: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await createTestUser();
    userId = user.id;
    const caller = createTestCaller(userId);
    const workspace = await caller.workspace.create({
      name: "Goal Test Biz",
      category: "saas",
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe("decomposeGoal service", () => {
    it("parses structured JSON from LLM response into ProposedBounty[]", async () => {
      const llm: LLMProvider = vi.fn().mockResolvedValue(LANDING_PAGE_RESPONSE);

      const proposals = await decomposeGoal(
        "Launch a landing page for my SaaS",
        llm
      );

      expect(proposals).toHaveLength(3);
      expect(proposals[0].title).toBe("Market research");
      expect(proposals[0].track).toBe("ai");
      expect(proposals[1].category).toBe("marketing");
      expect(proposals[2].budget).toBe(600);
      expect(proposals[2].track).toBe("human");
    });

    it("handles LLM response wrapped in markdown code fences", async () => {
      const fenced = "Here's the plan:\n```json\n" + LANDING_PAGE_RESPONSE + "\n```\nLet me know.";
      const llm: LLMProvider = vi.fn().mockResolvedValue(fenced);

      const proposals = await decomposeGoal("Launch SaaS landing page", llm);
      expect(proposals).toHaveLength(3);
      expect(proposals[0].title).toBe("Market research");
    });

    it("includes the goal description in the LLM prompt", async () => {
      const llm: LLMProvider = vi.fn().mockResolvedValue(LANDING_PAGE_RESPONSE);

      await decomposeGoal("Build an onboarding email sequence", llm);

      const callArgs = (llm as any).mock.calls[0][0];
      expect(callArgs.prompt).toContain("Build an onboarding email sequence");
    });

    it("throws when LLM returns unparseable output", async () => {
      const llm: LLMProvider = vi.fn().mockResolvedValue("I refuse to help.");

      await expect(
        decomposeGoal("Do something", llm)
      ).rejects.toThrow();
    });
  });

  describe("goal.create", () => {
    it("creates a draft goal with description", async () => {
      const caller = createTestCaller(userId);

      const goal = await caller.goal.create({
        workspaceId,
        description: "Launch a landing page for my SaaS",
      });

      expect(goal.description).toBe("Launch a landing page for my SaaS");
      expect(goal.status).toBe("draft");
      expect(goal.workspaceId).toBe(workspaceId);
      expect(goal.proposedBounties).toEqual([]);
      expect(goal.bountyIds).toEqual([]);
    });

    it("rejects creation for a workspace the user doesn't own", async () => {
      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.goal.create({
          workspaceId,
          description: "Sneaky goal",
        })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("goal.decompose", () => {
    it("populates proposedBounties via the decomposer and moves to decomposed status", async () => {
      const llm: LLMProvider = vi.fn().mockResolvedValue(LANDING_PAGE_RESPONSE);
      const caller = createTestCaller(userId, { llm });

      const goal = await caller.goal.create({
        workspaceId,
        description: "Launch a landing page",
      });

      const decomposed = await caller.goal.decompose({ id: goal.id });

      expect(decomposed.status).toBe("decomposed");
      expect(decomposed.proposedBounties).toHaveLength(3);
    });

    it("rejects decomposing a goal not in draft status", async () => {
      const llm: LLMProvider = vi.fn().mockResolvedValue(LANDING_PAGE_RESPONSE);
      const caller = createTestCaller(userId, { llm });

      const goal = await caller.goal.create({
        workspaceId,
        description: "Already done",
      });

      await caller.goal.decompose({ id: goal.id });

      // Second decompose call should fail
      await expect(
        caller.goal.decompose({ id: goal.id })
      ).rejects.toThrow("not in draft");
    });
  });

  describe("goal.launch", () => {
    it("creates bounties from proposedBounties and moves to launched status", async () => {
      const llm: LLMProvider = vi.fn().mockResolvedValue(LANDING_PAGE_RESPONSE);
      const caller = createTestCaller(userId, { llm });

      const goal = await caller.goal.create({
        workspaceId,
        description: "Launch landing page",
      });

      await caller.goal.decompose({ id: goal.id });

      const launched = await caller.goal.launch({
        id: goal.id,
        deadline: new Date("2026-07-01").toISOString(),
      });

      expect(launched.status).toBe("launched");
      expect(launched.bountyIds).toHaveLength(3);

      // Verify actual Bounty records were created
      const bounties = await prisma.bounty.findMany({
        where: { id: { in: launched.bountyIds } },
      });
      expect(bounties).toHaveLength(3);
      const titles = bounties.map((b) => b.title).sort();
      expect(titles).toEqual(["Copywriting", "Market research", "Visual design"]);

      // Bounties start as drafts — founder can review/adjust before publishing
      expect(bounties.every((b) => b.status === "draft")).toBe(true);
    });

    it("rejects launching a goal not in decomposed status", async () => {
      const caller = createTestCaller(userId);
      const goal = await caller.goal.create({
        workspaceId,
        description: "Premature",
      });

      await expect(
        caller.goal.launch({
          id: goal.id,
          deadline: new Date("2026-07-01").toISOString(),
        })
      ).rejects.toThrow("not in decomposed");
    });
  });
});
