import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { createTestCaller, createTestUser, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";

describe("workspace", () => {
  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe("create", () => {
    it("creates a workspace with name, category, and correct defaults", async () => {
      const user = await createTestUser();
      const caller = createTestCaller(user.id);

      const workspace = await caller.workspace.create({
        name: "My Startup",
        category: "saas",
      });

      expect(workspace.name).toBe("My Startup");
      expect(workspace.category).toBe("saas");
      expect(workspace.ownerId).toBe(user.id);
      expect(workspace.plan).toBe("free");
      expect(workspace.monthlyAiBudget.toString()).toBe("0");
      expect(workspace.monthlyBountySpend.toString()).toBe("0");
      expect(workspace.id).toBeDefined();
    });

    it("rejects unauthenticated requests", async () => {
      const caller = createTestCaller(); // no userId

      await expect(
        caller.workspace.create({ name: "Nope", category: "saas" })
      ).rejects.toThrow("UNAUTHORIZED");
    });
  });

  describe("get", () => {
    it("returns a workspace to its owner", async () => {
      const user = await createTestUser();
      const caller = createTestCaller(user.id);

      const created = await caller.workspace.create({
        name: "My Startup",
        category: "saas",
      });

      const fetched = await caller.workspace.get({ id: created.id });
      expect(fetched.id).toBe(created.id);
      expect(fetched.name).toBe("My Startup");
    });

    it("rejects access from a non-owner", async () => {
      const owner = await createTestUser({ email: "owner@test.com" });
      const other = await createTestUser({ email: "other@test.com" });

      const ownerCaller = createTestCaller(owner.id);
      const otherCaller = createTestCaller(other.id);

      const workspace = await ownerCaller.workspace.create({
        name: "Private Biz",
        category: "fintech",
      });

      await expect(
        otherCaller.workspace.get({ id: workspace.id })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("list", () => {
    it("returns only the current user's workspaces", async () => {
      const alice = await createTestUser({ email: "alice@test.com" });
      const bob = await createTestUser({ email: "bob@test.com" });

      const aliceCaller = createTestCaller(alice.id);
      const bobCaller = createTestCaller(bob.id);

      await aliceCaller.workspace.create({ name: "Alice Co", category: "saas" });
      await aliceCaller.workspace.create({ name: "Alice Side", category: "ecommerce" });
      await bobCaller.workspace.create({ name: "Bob Inc", category: "fintech" });

      const aliceWorkspaces = await aliceCaller.workspace.list();
      expect(aliceWorkspaces).toHaveLength(2);
      expect(aliceWorkspaces.map((w) => w.name).sort()).toEqual(["Alice Co", "Alice Side"]);

      const bobWorkspaces = await bobCaller.workspace.list();
      expect(bobWorkspaces).toHaveLength(1);
      expect(bobWorkspaces[0].name).toBe("Bob Inc");
    });

    it("returns empty list for user with no workspaces", async () => {
      const user = await createTestUser();
      const caller = createTestCaller(user.id);

      const workspaces = await caller.workspace.list();
      expect(workspaces).toEqual([]);
    });
  });
});
