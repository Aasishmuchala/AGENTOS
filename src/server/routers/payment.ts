import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";

const PLAN_LIMITS: Record<string, number> = {
  free: 5,
  starter: 50,
  growth: 300,
  enterprise: Infinity,
};

export { PLAN_LIMITS };

export const paymentRouter = router({
  getUsage: protectedProcedure
    .input(z.object({ workspaceId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findFirst({
        where: { id: input.workspaceId, ownerId: ctx.userId, deletedAt: null },
      });

      if (!workspace) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const aiTasksUsed = await ctx.prisma.payment.count({
        where: {
          userId: ctx.userId,
          type: "ai_usage",
          status: "captured",
        },
      });

      return {
        aiTasksUsed,
        aiTasksLimit: PLAN_LIMITS[workspace.plan] ?? PLAN_LIMITS.free,
        plan: workspace.plan,
      };
    }),

  getFinancials: protectedProcedure
    .input(z.object({ workspaceId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findFirst({
        where: { id: input.workspaceId, ownerId: ctx.userId, deletedAt: null },
      });

      if (!workspace) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const payments = await ctx.prisma.payment.findMany({
        where: {
          userId: ctx.userId,
          status: "captured",
        },
      });

      let aiSpend = 0;
      let humanSpend = 0;

      for (const p of payments) {
        const amount = Number(p.amount);
        if (p.type === "ai_usage" || p.type === "overage") {
          aiSpend += amount;
        } else if (p.type === "escrow" || p.type === "payout") {
          humanSpend += amount;
        }
      }

      const totalSpend = aiSpend + humanSpend;

      const bountyCount = await ctx.prisma.bounty.count({
        where: { workspaceId: input.workspaceId, deletedAt: null },
      });

      const completedCount = await ctx.prisma.bounty.count({
        where: { workspaceId: input.workspaceId, status: "completed", deletedAt: null },
      });

      return {
        totalSpend: totalSpend.toString(),
        aiSpend: aiSpend.toString(),
        humanSpend: humanSpend.toString(),
        bountyCount,
        completedCount,
      };
    }),
});
