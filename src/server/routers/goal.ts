import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";
import {
  decomposeGoal,
  type ProposedBounty,
} from "@/server/services/goalDecomposer";

export const goalRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().uuid(),
        description: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findFirst({
        where: { id: input.workspaceId, ownerId: ctx.userId, deletedAt: null },
      });
      if (!workspace) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return ctx.prisma.goal.create({
        data: {
          workspaceId: input.workspaceId,
          description: input.description,
        },
      });
    }),

  decompose: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.llm) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "LLM provider not configured.",
        });
      }

      const goal = await ctx.prisma.goal.findUnique({
        where: { id: input.id },
        include: { workspace: true },
      });
      if (!goal || goal.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      if (goal.status !== "draft") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Goal is not in draft status (got "${goal.status}").`,
        });
      }

      const proposals = await decomposeGoal(goal.description, ctx.llm);

      return ctx.prisma.goal.update({
        where: { id: input.id },
        data: {
          status: "decomposed",
          proposedBounties: proposals as unknown as object,
        },
      });
    }),

  launch: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        deadline: z.string().datetime(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const goal = await ctx.prisma.goal.findUnique({
        where: { id: input.id },
        include: { workspace: true },
      });
      if (!goal || goal.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      if (goal.status !== "decomposed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Goal is not in decomposed status (got "${goal.status}").`,
        });
      }

      const proposals = goal.proposedBounties as unknown as ProposedBounty[];
      const deadline = new Date(input.deadline);

      const createdBounties = await ctx.prisma.$transaction(
        proposals.map((p) =>
          ctx.prisma.bounty.create({
            data: {
              workspaceId: goal.workspaceId,
              title: p.title,
              description: p.description,
              track: p.track,
              category: p.category,
              budget: p.budget ?? null,
              deadline,
              successCriteria: p.successCriteria,
            },
          })
        )
      );

      return ctx.prisma.goal.update({
        where: { id: input.id },
        data: {
          status: "launched",
          bountyIds: createdBounties.map((b) => b.id),
        },
      });
    }),
});
