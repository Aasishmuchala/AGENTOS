import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { createTestCaller, createTestUser, createBountyAtStatus, seedAgents, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";

describe("bounty", () => {
  let userId: string;
  let workspaceId: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await createTestUser();
    userId = user.id;
    const caller = createTestCaller(userId);
    const workspace = await caller.workspace.create({
      name: "Test Biz",
      category: "saas",
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe("create", () => {
    it("creates a draft bounty with required fields", async () => {
      const caller = createTestCaller(userId);

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write landing page copy",
        description: "# Landing Page\nWrite compelling copy for our SaaS landing page.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: ["Headline under 10 words", "3 benefit sections"],
      });

      expect(bounty.title).toBe("Write landing page copy");
      expect(bounty.track).toBe("ai");
      expect(bounty.category).toBe("marketing");
      expect(bounty.status).toBe("draft");
      expect(bounty.workspaceId).toBe(workspaceId);
      expect(bounty.budget).toBeNull();
      expect(bounty.assignedTo).toBeNull();
      expect(bounty.revisionCount).toBe(0);
    });

    it("creates a human-track bounty with budget", async () => {
      const caller = createTestCaller(userId);

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Design logo",
        description: "Create a modern logo for our brand.",
        track: "human",
        category: "design",
        budget: 500,
        deadline: new Date("2026-05-15").toISOString(),
        successCriteria: ["3 variations", "SVG format"],
      });

      expect(bounty.track).toBe("human");
      expect(bounty.budget?.toString()).toBe("500");
    });

    it("rejects bounty creation for a workspace the user doesn't own", async () => {
      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.bounty.create({
          workspaceId,
          title: "Sneaky bounty",
          description: "Should not be allowed",
          track: "ai",
          category: "engineering",
          deadline: new Date("2026-05-01").toISOString(),
          successCriteria: [],
        })
      ).rejects.toThrow("NOT_FOUND");
    });

    it("rejects unauthenticated requests", async () => {
      const caller = createTestCaller(); // no userId

      await expect(
        caller.bounty.create({
          workspaceId,
          title: "Nope",
          description: "Nope",
          track: "ai",
          category: "marketing",
          deadline: new Date("2026-05-01").toISOString(),
          successCriteria: [],
        })
      ).rejects.toThrow("UNAUTHORIZED");
    });
  });

  describe("publish", () => {
    it("transitions a draft bounty to published", async () => {
      const caller = createTestCaller(userId);

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write blog post",
        description: "Write a 1000 word blog post about AI agents.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: ["1000 words", "SEO optimized"],
      });

      const published = await caller.bounty.publish({ id: bounty.id });
      expect(published.status).toBe("published");
    });

    it("rejects publishing a bounty that is not in draft status", async () => {
      const caller = createTestCaller(userId);

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Already published",
        description: "This will be published first.",
        track: "ai",
        category: "engineering",
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: [],
      });

      // Publish it once
      await caller.bounty.publish({ id: bounty.id });

      // Try to publish again — should fail
      await expect(
        caller.bounty.publish({ id: bounty.id })
      ).rejects.toThrow("Cannot publish");
    });

    it("rejects publishing a bounty the user doesn't own", async () => {
      const caller = createTestCaller(userId);

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "My bounty",
        description: "Owned by original user.",
        track: "ai",
        category: "ops",
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: [],
      });

      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.bounty.publish({ id: bounty.id })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("list", () => {
    it("returns bounties for a workspace filtered by status", async () => {
      const caller = createTestCaller(userId);

      await caller.bounty.create({
        workspaceId,
        title: "Draft one",
        description: "A draft.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: [],
      });

      const b2 = await caller.bounty.create({
        workspaceId,
        title: "Published one",
        description: "Will be published.",
        track: "human",
        category: "design",
        budget: 200,
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: [],
      });
      await caller.bounty.publish({ id: b2.id });

      // All bounties
      const all = await caller.bounty.list({ workspaceId });
      expect(all).toHaveLength(2);

      // Filter by status
      const drafts = await caller.bounty.list({ workspaceId, status: "draft" });
      expect(drafts).toHaveLength(1);
      expect(drafts[0].title).toBe("Draft one");

      // Filter by track
      const humanOnly = await caller.bounty.list({ workspaceId, track: "human" });
      expect(humanOnly).toHaveLength(1);
      expect(humanOnly[0].title).toBe("Published one");
    });

    it("rejects listing bounties for a workspace the user doesn't own", async () => {
      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.bounty.list({ workspaceId })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("get", () => {
    it("returns a bounty by id within the user's workspace", async () => {
      const caller = createTestCaller(userId);

      const created = await caller.bounty.create({
        workspaceId,
        title: "Fetch me",
        description: "Should be fetchable.",
        track: "ai",
        category: "ops",
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: ["Done"],
      });

      const fetched = await caller.bounty.get({ id: created.id });
      expect(fetched.id).toBe(created.id);
      expect(fetched.title).toBe("Fetch me");
      expect(fetched.successCriteria).toEqual(["Done"]);
    });

    it("rejects fetching a bounty from another user's workspace", async () => {
      const caller = createTestCaller(userId);

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Private bounty",
        description: "Not for you.",
        track: "ai",
        category: "finance",
        deadline: new Date("2026-05-01").toISOString(),
        successCriteria: [],
      });

      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.bounty.get({ id: bounty.id })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("submitDeliverables", () => {
    it("submits deliverables and transitions to submitted", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "in_progress");

      const submitted = await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [
          { type: "text", content: "Here is the landing page copy." },
          { type: "link", content: "https://example.com/preview" },
        ],
      });

      expect(submitted.status).toBe("submitted");

      // Verify deliverables were created
      const fetched = await caller.bounty.get({ id: bounty.id });
      expect(fetched.deliverables).toHaveLength(2);
      expect(fetched.deliverables[0].content).toBe("Here is the landing page copy.");
    });

    it("rejects submission for a bounty not in in_progress status", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "draft");

      await expect(
        caller.bounty.submitDeliverables({
          bountyId: bounty.id,
          deliverables: [{ type: "text", content: "Too early" }],
        })
      ).rejects.toThrow("Cannot submit");
    });
  });

  describe("review", () => {
    it("approves a submitted bounty and moves to completed", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "in_progress");

      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "Done." }],
      });

      const reviewed = await caller.bounty.review({
        bountyId: bounty.id,
        decision: "approved",
        rating: 5,
      });

      expect(reviewed.status).toBe("completed");
      expect(reviewed.rating).toBe(5);
    });

    it("rejects a bounty with feedback, increments revision count, returns to in_progress", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "in_progress");

      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "First attempt." }],
      });

      const rejected = await caller.bounty.review({
        bountyId: bounty.id,
        decision: "rejected",
        feedback: "Needs more detail in section 2.",
      });

      expect(rejected.status).toBe("in_progress");
      expect(rejected.revisionCount).toBe(1);
    });

    it("blocks revision after 2 rejections — stays rejected", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "in_progress");

      // Revision 1
      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "Attempt 1" }],
      });
      await caller.bounty.review({
        bountyId: bounty.id,
        decision: "rejected",
        feedback: "Try again",
      });

      // Revision 2
      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "Attempt 2" }],
      });
      await caller.bounty.review({
        bountyId: bounty.id,
        decision: "rejected",
        feedback: "Still not right",
      });

      // Revision 3 — submit works
      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "Attempt 3" }],
      });

      // But rejection #3 should leave it as rejected (no more auto-return to in_progress)
      const final = await caller.bounty.review({
        bountyId: bounty.id,
        decision: "rejected",
        feedback: "Max revisions exceeded",
      });

      expect(final.status).toBe("rejected");
      expect(final.revisionCount).toBe(3);
    });

    it("rejects review on a bounty not in submitted status", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "draft");

      await expect(
        caller.bounty.review({
          bountyId: bounty.id,
          decision: "approved",
          rating: 5,
        })
      ).rejects.toThrow("Cannot review");
    });
  });

  describe("dispute", () => {
    it("transitions a rejected bounty to disputed", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "in_progress");

      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "My work" }],
      });

      // Exhaust revisions
      for (let i = 0; i < 2; i++) {
        await caller.bounty.review({
          bountyId: bounty.id,
          decision: "rejected",
          feedback: `Rejection ${i + 1}`,
        });
        await caller.bounty.submitDeliverables({
          bountyId: bounty.id,
          deliverables: [{ type: "text", content: `Revision ${i + 2}` }],
        });
      }
      // Final rejection — stays rejected
      await caller.bounty.review({
        bountyId: bounty.id,
        decision: "rejected",
        feedback: "Final rejection",
      });

      const disputed = await caller.bounty.dispute({
        bountyId: bounty.id,
        reason: "Work met all success criteria.",
      });

      expect(disputed.status).toBe("disputed");
    });

    it("rejects dispute on a bounty not in rejected status", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "draft");

      await expect(
        caller.bounty.dispute({
          bountyId: bounty.id,
          reason: "Should not work",
        })
      ).rejects.toThrow("Cannot dispute");
    });
  });

  describe("publish (auto-assign)", () => {
    it("auto-assigns a matching deployed agent and moves to in_progress for AI track", async () => {
      const caller = createTestCaller(userId);

      // Seed agents and deploy a marketing agent
      const agents = await seedAgents();
      const contentWriter = agents.find((a) => a.name === "Content Writer")!;
      await caller.agent.deploy({ workspaceId, agentId: contentWriter.id });

      // Create and publish an AI marketing bounty
      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write social posts",
        description: "Create 5 social media posts.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["5 posts"],
      });

      const published = await caller.bounty.publish({ id: bounty.id });

      expect(published.status).toBe("in_progress");
      expect(published.assignedTo).toBe(contentWriter.id);
      expect(published.assignedType).toBe("agent");
    });

    it("stays published when no matching agent is deployed (AI track)", async () => {
      const caller = createTestCaller(userId);

      // Seed agents but deploy an engineering agent, not marketing
      const agents = await seedAgents();
      const codeAssistant = agents.find((a) => a.name === "Code Assistant")!;
      await caller.agent.deploy({ workspaceId, agentId: codeAssistant.id });

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write blog post",
        description: "Blog about AI.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["1000 words"],
      });

      const published = await caller.bounty.publish({ id: bounty.id });

      // No matching marketing agent deployed — stays published
      expect(published.status).toBe("published");
      expect(published.assignedTo).toBeNull();
    });

    it("does not auto-assign for human track bounties", async () => {
      const caller = createTestCaller(userId);

      await seedAgents();
      const agents = await caller.agent.list({});
      await caller.agent.deploy({ workspaceId, agentId: agents[0].id });

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Design a logo",
        description: "Brand logo needed.",
        track: "human",
        category: "design",
        budget: 300,
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["3 options"],
      });

      const published = await caller.bounty.publish({ id: bounty.id });

      expect(published.status).toBe("published");
      expect(published.assignedTo).toBeNull();
    });
  });

  describe("publish (auto-execute)", () => {
    /**
     * Publish is the trigger for the agent deployment workflow: it auto-assigns
     * a matching agent AND, when an LLM is present on the Context, kicks off
     * `executeBountyWithAgent` synchronously. LLM is injected via the same DI
     * pattern used by goal.decompose — keeping the real OpenAI/Anthropic SDK
     * calls out of every unit test.
     *
     * MVP is synchronous; production will need a job queue so that a slow LLM
     * doesn't hold the publish request open for 30+ seconds.
     */
    const fakeLLM = async ({ prompt }: { prompt: string; model: string }) =>
      `LLM response for: ${prompt.split("\n")[0]}`;

    it("AI bounty + matching deployed agent + LLM → runs executor and ends in submitted", async () => {
      const caller = createTestCaller(userId, { llm: fakeLLM });
      const agents = await seedAgents();
      const contentWriter = agents.find((a) => a.name === "Content Writer")!;
      await caller.agent.deploy({ workspaceId, agentId: contentWriter.id });

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write social posts",
        description: "Create 5 social media posts.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["5 posts"],
      });

      const published = await caller.bounty.publish({ id: bounty.id });

      expect(published.status).toBe("submitted");
      expect(published.assignedTo).toBe(contentWriter.id);

      const deliverables = await prisma.deliverable.findMany({
        where: { bountyId: bounty.id },
      });
      expect(deliverables).toHaveLength(1);
      expect(deliverables[0].type).toBe("text");
      expect(deliverables[0].content).toContain("LLM response for:");

      const payments = await prisma.payment.findMany({
        where: { bountyId: bounty.id, type: "ai_usage" },
      });
      expect(payments).toHaveLength(1);

      const updatedAgent = await prisma.agent.findUnique({ where: { id: contentWriter.id } });
      expect(updatedAgent?.totalTasks).toBe(1);
    });

    it("AI bounty + no matching agent + LLM → stays published, LLM not invoked", async () => {
      const llm = vi.fn(fakeLLM);
      const caller = createTestCaller(userId, { llm });

      const agents = await seedAgents();
      const codeAssistant = agents.find((a) => a.name === "Code Assistant")!;
      await caller.agent.deploy({ workspaceId, agentId: codeAssistant.id });

      // Marketing bounty, but only engineering agent is deployed
      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write blog post",
        description: "Blog about AI.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["1000 words"],
      });

      const published = await caller.bounty.publish({ id: bounty.id });

      expect(published.status).toBe("published");
      expect(published.assignedTo).toBeNull();
      expect(llm).not.toHaveBeenCalled();
      expect(await prisma.deliverable.count({ where: { bountyId: bounty.id } })).toBe(0);
    });

    it("human-track bounty + LLM → LLM not invoked regardless of deployed agents", async () => {
      const llm = vi.fn(fakeLLM);
      const caller = createTestCaller(userId, { llm });

      await seedAgents();
      const agents = await caller.agent.list({});
      await caller.agent.deploy({ workspaceId, agentId: agents[0].id });

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Photograph product",
        description: "Studio photography.",
        track: "human",
        category: "design",
        budget: 500,
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["10 shots"],
      });

      const published = await caller.bounty.publish({ id: bounty.id });

      expect(published.status).toBe("published");
      expect(llm).not.toHaveBeenCalled();
    });

    it("LLM throws → publish throws, bounty stays in in_progress (no deliverable, no silent recovery)", async () => {
      const llm = vi.fn(async () => {
        throw new Error("LLM API unavailable");
      });
      const caller = createTestCaller(userId, { llm });
      const agents = await seedAgents();
      const contentWriter = agents.find((a) => a.name === "Content Writer")!;
      await caller.agent.deploy({ workspaceId, agentId: contentWriter.id });

      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Write newsletter",
        description: "Monthly newsletter.",
        track: "ai",
        category: "marketing",
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["500 words"],
      });

      await expect(caller.bounty.publish({ id: bounty.id })).rejects.toThrow();

      // Bounty was auto-assigned to in_progress BEFORE executor ran — it
      // stays stuck there. MVP leaves recovery to manual retry; the test
      // pins this behavior so future changes are deliberate.
      const stuck = await prisma.bounty.findUnique({ where: { id: bounty.id } });
      expect(stuck?.status).toBe("in_progress");
      expect(stuck?.assignedTo).toBe(contentWriter.id);
      expect(await prisma.deliverable.count({ where: { bountyId: bounty.id } })).toBe(0);
    });
  });
});
