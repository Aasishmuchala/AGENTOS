import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { createTestCaller, createTestUser, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";

describe("freelancer flow", () => {
  let founderId: string;
  let freelancerId: string;
  let workspaceId: string;
  let publishedBountyId: string;

  beforeEach(async () => {
    await cleanDatabase();

    const founder = await createTestUser({ role: "founder" });
    founderId = founder.id;

    const freelancer = await createTestUser({ role: "freelancer" });
    freelancerId = freelancer.id;

    const founderCaller = createTestCaller(founderId);
    const workspace = await founderCaller.workspace.create({
      name: "Founder Biz",
      category: "saas",
    });
    workspaceId = workspace.id;

    // Create and publish a human-track bounty
    const bounty = await founderCaller.bounty.create({
      workspaceId,
      title: "Design a logo",
      description: "Create a modern logo for our SaaS.",
      track: "human",
      category: "design",
      budget: 500,
      deadline: new Date("2026-06-01").toISOString(),
      successCriteria: ["3 variations", "SVG format"],
    });
    await founderCaller.bounty.publish({ id: bounty.id });
    publishedBountyId = bounty.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe("listAvailable", () => {
    it("freelancer can browse published human-track bounties", async () => {
      const caller = createTestCaller(freelancerId);

      const available = await caller.bounty.listAvailable({});
      expect(available).toHaveLength(1);
      expect(available[0].title).toBe("Design a logo");
      expect(available[0].track).toBe("human");
      expect(available[0].status).toBe("published");
    });

    it("filters by category", async () => {
      const caller = createTestCaller(freelancerId);

      const design = await caller.bounty.listAvailable({ category: "design" });
      expect(design).toHaveLength(1);

      const engineering = await caller.bounty.listAvailable({ category: "engineering" });
      expect(engineering).toHaveLength(0);
    });

    it("does not show AI-track or non-published bounties", async () => {
      const founderCaller = createTestCaller(founderId);

      // Create an AI-track bounty (published)
      const aiBounty = await founderCaller.bounty.create({
        workspaceId,
        title: "AI task",
        description: "Routine work.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });
      await founderCaller.bounty.publish({ id: aiBounty.id });

      // Create a draft human bounty
      await founderCaller.bounty.create({
        workspaceId,
        title: "Draft bounty",
        description: "Not published yet.",
        track: "human",
        category: "ops",
        budget: 100,
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });

      const caller = createTestCaller(freelancerId);
      const available = await caller.bounty.listAvailable({});

      // Only the original published human bounty should show
      expect(available).toHaveLength(1);
      expect(available[0].title).toBe("Design a logo");
    });
  });

  describe("claim", () => {
    it("freelancer claims a bounty with a proposal", async () => {
      const caller = createTestCaller(freelancerId);

      const claim = await caller.bounty.claim({
        bountyId: publishedBountyId,
        proposal: "I have 5 years of logo design experience. Will deliver 3 concepts in Figma.",
        estimatedDays: 3,
      });

      expect(claim.bountyId).toBe(publishedBountyId);
      expect(claim.freelancerId).toBe(freelancerId);
      expect(claim.status).toBe("pending");
      expect(claim.proposal).toContain("5 years");
    });

    it("rejects claiming an AI-track bounty", async () => {
      const founderCaller = createTestCaller(founderId);
      const aiBounty = await founderCaller.bounty.create({
        workspaceId,
        title: "AI work",
        description: "Automated.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });
      await founderCaller.bounty.publish({ id: aiBounty.id });

      const caller = createTestCaller(freelancerId);
      await expect(
        caller.bounty.claim({
          bountyId: aiBounty.id,
          proposal: "I can do this",
          estimatedDays: 1,
        })
      ).rejects.toThrow("Only human-track");
    });

    it("rejects duplicate claims from the same freelancer", async () => {
      const caller = createTestCaller(freelancerId);

      await caller.bounty.claim({
        bountyId: publishedBountyId,
        proposal: "First claim.",
        estimatedDays: 2,
      });

      await expect(
        caller.bounty.claim({
          bountyId: publishedBountyId,
          proposal: "Second claim.",
          estimatedDays: 3,
        })
      ).rejects.toThrow("already claimed");
    });

    it("rejects claiming a non-published bounty", async () => {
      const founderCaller = createTestCaller(founderId);
      const draft = await founderCaller.bounty.create({
        workspaceId,
        title: "Still draft",
        description: "Not ready.",
        track: "human",
        category: "ops",
        budget: 50,
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: [],
      });

      const caller = createTestCaller(freelancerId);
      await expect(
        caller.bounty.claim({
          bountyId: draft.id,
          proposal: "Pick me",
          estimatedDays: 1,
        })
      ).rejects.toThrow("not available");
    });
  });

  describe("acceptClaim", () => {
    it("founder accepts a claim — bounty moves to in_progress with freelancer assigned", async () => {
      const freelancerCaller = createTestCaller(freelancerId);
      const founderCaller = createTestCaller(founderId);

      const claim = await freelancerCaller.bounty.claim({
        bountyId: publishedBountyId,
        proposal: "I'll nail this.",
        estimatedDays: 2,
      });

      const result = await founderCaller.bounty.acceptClaim({ claimId: claim.id });

      expect(result.status).toBe("in_progress");
      expect(result.assignedTo).toBe(freelancerId);
      expect(result.assignedType).toBe("freelancer");
    });

    it("rejects if a non-owner tries to accept", async () => {
      const freelancerCaller = createTestCaller(freelancerId);
      const otherFounder = await createTestUser({ role: "founder" });
      const otherCaller = createTestCaller(otherFounder.id);

      const claim = await freelancerCaller.bounty.claim({
        bountyId: publishedBountyId,
        proposal: "Hire me.",
        estimatedDays: 1,
      });

      await expect(
        otherCaller.bounty.acceptClaim({ claimId: claim.id })
      ).rejects.toThrow("NOT_FOUND");
    });
  });
});
