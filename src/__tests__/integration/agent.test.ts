import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { createTestCaller, createTestUser, seedAgents, cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";

describe("agent", () => {
  let userId: string;
  let workspaceId: string;

  beforeEach(async () => {
    await cleanDatabase();
    await seedAgents();
    const user = await createTestUser();
    userId = user.id;
    const caller = createTestCaller(userId);
    const workspace = await caller.workspace.create({
      name: "Agent Test Biz",
      category: "saas",
    });
    workspaceId = workspace.id;
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe("list", () => {
    it("returns all published agents", async () => {
      const caller = createTestCaller(userId);
      const agents = await caller.agent.list({});
      expect(agents).toHaveLength(4);
      expect(agents.map((a) => a.name).sort()).toEqual([
        "Code Assistant",
        "Content Writer",
        "Data Processor",
        "Research Analyst",
      ]);
    });

    it("filters agents by category", async () => {
      const caller = createTestCaller(userId);

      const marketing = await caller.agent.list({ category: "marketing" });
      expect(marketing).toHaveLength(1);
      expect(marketing[0].name).toBe("Content Writer");

      const ops = await caller.agent.list({ category: "operations" });
      expect(ops).toHaveLength(2);
    });
  });

  describe("get", () => {
    it("returns agent details by id", async () => {
      const caller = createTestCaller(userId);
      const agents = await caller.agent.list({});
      const agent = await caller.agent.get({ id: agents[0].id });

      expect(agent.name).toBeDefined();
      expect(agent.description).toBeDefined();
      expect(agent.capabilities).toBeDefined();
      expect(agent.provider).toBeDefined();
    });
  });

  describe("deploy", () => {
    it("deploys an agent to a workspace", async () => {
      const caller = createTestCaller(userId);
      const agents = await caller.agent.list({});

      const instance = await caller.agent.deploy({
        workspaceId,
        agentId: agents[0].id,
      });

      expect(instance.workspaceId).toBe(workspaceId);
      expect(instance.agentId).toBe(agents[0].id);
      expect(instance.status).toBe("active");
    });

    it("rejects deploying the same agent twice to one workspace", async () => {
      const caller = createTestCaller(userId);
      const agents = await caller.agent.list({});

      await caller.agent.deploy({ workspaceId, agentId: agents[0].id });

      await expect(
        caller.agent.deploy({ workspaceId, agentId: agents[0].id })
      ).rejects.toThrow("already deployed");
    });

    it("rejects deploying to a workspace the user doesn't own", async () => {
      const other = await createTestUser();
      const otherCaller = createTestCaller(other.id);
      const agents = await otherCaller.agent.list({});

      await expect(
        otherCaller.agent.deploy({ workspaceId, agentId: agents[0].id })
      ).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("remove", () => {
    it("removes a deployed agent from workspace", async () => {
      const caller = createTestCaller(userId);
      const agents = await caller.agent.list({});

      const instance = await caller.agent.deploy({
        workspaceId,
        agentId: agents[0].id,
      });

      const removed = await caller.agent.remove({ instanceId: instance.id });
      expect(removed.status).toBe("removed");
    });
  });

  describe("listDeployed", () => {
    it("returns only active agents for a workspace", async () => {
      const caller = createTestCaller(userId);
      const agents = await caller.agent.list({});

      await caller.agent.deploy({ workspaceId, agentId: agents[0].id });
      await caller.agent.deploy({ workspaceId, agentId: agents[1].id });

      const deployed = await caller.agent.listDeployed({ workspaceId });
      expect(deployed).toHaveLength(2);
    });
  });
});
