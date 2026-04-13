import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { createTestCaller, createTestUser, createBountyAtStatus, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";

describe("knowledge", () => {
  let userId: string;
  let workspaceId: string;

  beforeEach(async () => {
    await cleanDatabase();
    const user = await createTestUser();
    userId = user.id;
    const caller = createTestCaller(userId);
    const workspace = await caller.workspace.create({
      name: "Knowledge Test Biz",
      category: "saas",
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe("auto-indexing on approval", () => {
    it("creates KnowledgeItem records from deliverables when bounty is approved", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "in_progress");

      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [
          { type: "text", content: "Final landing page copy goes here." },
          { type: "link", content: "https://figma.com/file/abc" },
        ],
      });

      // Before approval — no knowledge items
      const before = await prisma.knowledgeItem.findMany({ where: { workspaceId } });
      expect(before).toHaveLength(0);

      await caller.bounty.review({
        bountyId: bounty.id,
        decision: "approved",
        rating: 5,
      });

      const after = await prisma.knowledgeItem.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "asc" },
      });
      expect(after).toHaveLength(2);
      expect(after[0].content).toBe("Final landing page copy goes here.");
      expect(after[0].type).toBe("text");
      expect(after[0].sourceBountyId).toBe(bounty.id);
      expect(after[1].type).toBe("link");
    });

    it("does NOT index when bounty is rejected", async () => {
      const caller = createTestCaller(userId);
      const bounty = await createBountyAtStatus(caller, workspaceId, "in_progress");

      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "Bad work." }],
      });

      await caller.bounty.review({
        bountyId: bounty.id,
        decision: "rejected",
        feedback: "Try again.",
      });

      const items = await prisma.knowledgeItem.findMany({ where: { workspaceId } });
      expect(items).toHaveLength(0);
    });

    it("uses the bounty title as the knowledge item title", async () => {
      const caller = createTestCaller(userId);
      const bounty = await caller.bounty.create({
        workspaceId,
        title: "Q3 Marketing Brief",
        description: "Strategy for Q3.",
        track: "human",
        category: "marketing",
        budget: 200,
        deadline: new Date("2026-06-01").toISOString(),
        successCriteria: ["1 page brief"],
      });
      await caller.bounty.publish({ id: bounty.id });
      // Move directly to in_progress (skip claim flow for this test)
      await prisma.bounty.update({
        where: { id: bounty.id },
        data: { status: "in_progress" },
      });

      await caller.bounty.submitDeliverables({
        bountyId: bounty.id,
        deliverables: [{ type: "text", content: "The brief." }],
      });
      await caller.bounty.review({
        bountyId: bounty.id,
        decision: "approved",
        rating: 4,
      });

      const items = await prisma.knowledgeItem.findMany({ where: { workspaceId } });
      expect(items[0].title).toBe("Q3 Marketing Brief");
    });
  });

  describe("search", () => {
    async function seedKnowledge(items: { title: string; content: string; tags?: string[]; type?: "file" | "text" | "link" | "code" }[]) {
      for (const item of items) {
        await prisma.knowledgeItem.create({
          data: {
            workspaceId,
            title: item.title,
            content: item.content,
            type: item.type ?? "text",
            tags: item.tags ?? [],
          },
        });
      }
    }

    it("returns items matching the query in title or content (case-insensitive)", async () => {
      const caller = createTestCaller(userId);
      await seedKnowledge([
        { title: "Landing Page Copy", content: "Headlines about AI agents." },
        { title: "Logo Design", content: "Three logo variations." },
        { title: "API Docs", content: "REST endpoints for AI features." },
      ]);

      const results = await caller.knowledge.search({ workspaceId, query: "ai" });
      expect(results).toHaveLength(2);
      expect(results.map((r) => r.title).sort()).toEqual(["API Docs", "Landing Page Copy"]);
    });

    it("returns empty array when no matches", async () => {
      const caller = createTestCaller(userId);
      await seedKnowledge([{ title: "Nothing here", content: "Just words." }]);

      const results = await caller.knowledge.search({ workspaceId, query: "xyzzy" });
      expect(results).toEqual([]);
    });

    it("rejects search across workspaces the user doesn't own", async () => {
      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.knowledge.search({ workspaceId, query: "anything" })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("list", () => {
    beforeEach(async () => {
      await prisma.knowledgeItem.createMany({
        data: [
          { workspaceId, title: "A", content: "a", type: "text", tags: ["marketing"] },
          { workspaceId, title: "B", content: "b", type: "link", tags: ["marketing", "design"] },
          { workspaceId, title: "C", content: "c", type: "code", tags: ["engineering"] },
        ],
      });
    });

    it("returns all items for the workspace", async () => {
      const caller = createTestCaller(userId);
      const items = await caller.knowledge.list({ workspaceId });
      expect(items).toHaveLength(3);
    });

    it("filters by type", async () => {
      const caller = createTestCaller(userId);
      const codeItems = await caller.knowledge.list({ workspaceId, type: "code" });
      expect(codeItems).toHaveLength(1);
      expect(codeItems[0].title).toBe("C");
    });

    it("filters by tag", async () => {
      const caller = createTestCaller(userId);
      const marketing = await caller.knowledge.list({ workspaceId, tag: "marketing" });
      expect(marketing).toHaveLength(2);
    });
  });

  describe("pin", () => {
    it("toggles isPinned on a knowledge item", async () => {
      const caller = createTestCaller(userId);
      const item = await prisma.knowledgeItem.create({
        data: { workspaceId, title: "Important", content: "Pin me", type: "text" },
      });
      expect(item.isPinned).toBe(false);

      const pinned = await caller.knowledge.pin({ id: item.id });
      expect(pinned.isPinned).toBe(true);

      const unpinned = await caller.knowledge.pin({ id: item.id });
      expect(unpinned.isPinned).toBe(false);
    });

    it("rejects pinning items in a workspace the user doesn't own", async () => {
      const item = await prisma.knowledgeItem.create({
        data: { workspaceId, title: "X", content: "x", type: "text" },
      });
      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);

      await expect(
        otherCaller.knowledge.pin({ id: item.id })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("tag", () => {
    it("replaces tags on a knowledge item", async () => {
      const caller = createTestCaller(userId);
      const item = await prisma.knowledgeItem.create({
        data: { workspaceId, title: "T", content: "t", type: "text", tags: ["old"] },
      });

      const updated = await caller.knowledge.tag({
        id: item.id,
        tags: ["new", "fresh"],
      });
      expect(updated.tags.sort()).toEqual(["fresh", "new"]);
    });
  });
});
