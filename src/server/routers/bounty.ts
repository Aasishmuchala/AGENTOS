import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";

export const bountyRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().uuid(),
        title: z.string().min(1),
        description: z.string().min(1),
        track: z.enum(["ai", "human"]),
        category: z.enum(["marketing", "engineering", "design", "ops", "finance", "sales"]),
        budget: z.number().positive().optional(),
        deadline: z.string().datetime(),
        successCriteria: z.array(z.string()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Verify workspace ownership
      const workspace = await ctx.prisma.workspace.findFirst({
        where: { id: input.workspaceId, ownerId: ctx.userId, deletedAt: null },
      });

      if (!workspace) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return ctx.prisma.bounty.create({
        data: {
          workspaceId: input.workspaceId,
          title: input.title,
          description: input.description,
          track: input.track,
          category: input.category,
          budget: input.budget ?? null,
          deadline: new Date(input.deadline),
          successCriteria: input.successCriteria,
        },
      });
    }),

  publish: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const bounty = await ctx.prisma.bounty.findFirst({
        where: { id: input.id, deletedAt: null },
        include: { workspace: true },
      });

      if (!bounty || bounty.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      if (bounty.status !== "draft") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot publish a bounty in "${bounty.status}" status. Only draft bounties can be published.`,
        });
      }

      // For AI track, try to auto-assign a matching deployed agent
      if (bounty.track === "ai") {
        // Map bounty category to agent category
        const agentCategory = bounty.category === "ops" ? "operations" : bounty.category;

        const matchingInstance = await ctx.prisma.agentInstance.findFirst({
          where: {
            workspaceId: bounty.workspaceId,
            status: "active",
            agent: {
              category: agentCategory as any,
              isPublished: true,
            },
          },
          include: { agent: true },
        });

        if (matchingInstance) {
          return ctx.prisma.bounty.update({
            where: { id: input.id },
            data: {
              status: "in_progress",
              assignedTo: matchingInstance.agentId,
              assignedType: "agent",
            },
          });
        }
      }

      return ctx.prisma.bounty.update({
        where: { id: input.id },
        data: { status: "published" },
      });
    }),

  list: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().uuid(),
        status: z.enum(["draft", "published", "in_progress", "submitted", "in_review", "approved", "rejected", "completed", "disputed"]).optional(),
        track: z.enum(["ai", "human"]).optional(),
        category: z.enum(["marketing", "engineering", "design", "ops", "finance", "sales"]).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findFirst({
        where: { id: input.workspaceId, ownerId: ctx.userId, deletedAt: null },
      });

      if (!workspace) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return ctx.prisma.bounty.findMany({
        where: {
          workspaceId: input.workspaceId,
          deletedAt: null,
          ...(input.status && { status: input.status }),
          ...(input.track && { track: input.track }),
          ...(input.category && { category: input.category }),
        },
        orderBy: { createdAt: "desc" },
      });
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const bounty = await ctx.prisma.bounty.findFirst({
        where: { id: input.id, deletedAt: null },
        include: { workspace: true, deliverables: true },
      });

      if (!bounty || bounty.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return bounty;
    }),

  submitDeliverables: protectedProcedure
    .input(
      z.object({
        bountyId: z.string().uuid(),
        deliverables: z.array(
          z.object({
            type: z.enum(["file", "text", "link", "code"]),
            content: z.string().min(1),
            fileUrl: z.string().optional(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const bounty = await ctx.prisma.bounty.findFirst({
        where: { id: input.bountyId, deletedAt: null },
        include: { workspace: true },
      });

      if (!bounty || bounty.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      if (bounty.status !== "in_progress") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot submit deliverables for a bounty in "${bounty.status}" status.`,
        });
      }

      await ctx.prisma.deliverable.createMany({
        data: input.deliverables.map((d) => ({
          bountyId: input.bountyId,
          type: d.type,
          content: d.content,
          fileUrl: d.fileUrl ?? null,
        })),
      });

      return ctx.prisma.bounty.update({
        where: { id: input.bountyId },
        data: { status: "submitted" },
      });
    }),

  review: protectedProcedure
    .input(
      z.object({
        bountyId: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
        rating: z.number().int().min(1).max(5).optional(),
        feedback: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const bounty = await ctx.prisma.bounty.findFirst({
        where: { id: input.bountyId, deletedAt: null },
        include: { workspace: true },
      });

      if (!bounty || bounty.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      if (bounty.status !== "submitted") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot review a bounty in "${bounty.status}" status.`,
        });
      }

      // Create the review record
      await ctx.prisma.review.create({
        data: {
          bountyId: input.bountyId,
          reviewerId: ctx.userId,
          decision: input.decision,
          rating: input.rating ?? null,
          feedback: input.feedback ?? null,
        },
      });

      if (input.decision === "approved") {
        return ctx.prisma.bounty.update({
          where: { id: input.bountyId },
          data: {
            status: "completed",
            rating: input.rating ?? null,
          },
        });
      }

      // Rejected — increment revision count
      const newRevisionCount = bounty.revisionCount + 1;

      // If under max revisions (2), return to in_progress for another attempt
      if (newRevisionCount <= 2) {
        return ctx.prisma.bounty.update({
          where: { id: input.bountyId },
          data: {
            status: "in_progress",
            revisionCount: newRevisionCount,
          },
        });
      }

      // Max revisions exceeded — stays rejected
      return ctx.prisma.bounty.update({
        where: { id: input.bountyId },
        data: {
          status: "rejected",
          revisionCount: newRevisionCount,
        },
      });
    }),

  dispute: protectedProcedure
    .input(
      z.object({
        bountyId: z.string().uuid(),
        reason: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const bounty = await ctx.prisma.bounty.findFirst({
        where: { id: input.bountyId, deletedAt: null },
        include: { workspace: true },
      });

      if (!bounty) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      if (bounty.status !== "rejected") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot dispute a bounty in "${bounty.status}" status.`,
        });
      }

      return ctx.prisma.bounty.update({
        where: { id: input.bountyId },
        data: { status: "disputed" },
      });
    }),
});
