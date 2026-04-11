import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "@/server/trpc";

export const agentRouter = router({
  list: publicProcedure
    .input(
      z.object({
        category: z.enum(["marketing", "engineering", "design", "operations", "finance", "sales"]).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      return ctx.prisma.agent.findMany({
        where: {
          isPublished: true,
          ...(input.category && { category: input.category }),
        },
        orderBy: { totalTasks: "desc" },
      });
    }),

  get: publicProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const agent = await ctx.prisma.agent.findUnique({
        where: { id: input.id },
      });

      if (!agent || !agent.isPublished) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return agent;
    }),

  deploy: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().uuid(),
        agentId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findFirst({
        where: { id: input.workspaceId, ownerId: ctx.userId, deletedAt: null },
      });

      if (!workspace) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const existing = await ctx.prisma.agentInstance.findUnique({
        where: {
          workspaceId_agentId: {
            workspaceId: input.workspaceId,
            agentId: input.agentId,
          },
        },
      });

      if (existing && existing.status !== "removed") {
        throw new TRPCError({
          code: "CONFLICT",
          message: "This agent is already deployed to this workspace.",
        });
      }

      if (existing && existing.status === "removed") {
        return ctx.prisma.agentInstance.update({
          where: { id: existing.id },
          data: { status: "active" },
        });
      }

      return ctx.prisma.agentInstance.create({
        data: {
          workspaceId: input.workspaceId,
          agentId: input.agentId,
        },
      });
    }),

  remove: protectedProcedure
    .input(z.object({ instanceId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const instance = await ctx.prisma.agentInstance.findUnique({
        where: { id: input.instanceId },
        include: { workspace: true },
      });

      if (!instance || instance.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return ctx.prisma.agentInstance.update({
        where: { id: input.instanceId },
        data: { status: "removed" },
      });
    }),

  listDeployed: protectedProcedure
    .input(z.object({ workspaceId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findFirst({
        where: { id: input.workspaceId, ownerId: ctx.userId, deletedAt: null },
      });

      if (!workspace) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return ctx.prisma.agentInstance.findMany({
        where: {
          workspaceId: input.workspaceId,
          status: "active",
        },
        include: { agent: true },
      });
    }),
});
