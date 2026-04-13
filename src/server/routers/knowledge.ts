import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";

async function requireWorkspaceAccess(
  prisma: typeof import("@/lib/prisma").prisma,
  workspaceId: string,
  userId: string
) {
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, ownerId: userId, deletedAt: null },
  });
  if (!workspace) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }
  return workspace;
}

export const knowledgeRouter = router({
  search: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().uuid(),
        query: z.string().min(1),
      })
    )
    .query(async ({ ctx, input }) => {
      await requireWorkspaceAccess(ctx.prisma, input.workspaceId, ctx.userId);

      return ctx.prisma.knowledgeItem.findMany({
        where: {
          workspaceId: input.workspaceId,
          OR: [
            { title: { contains: input.query, mode: "insensitive" } },
            { content: { contains: input.query, mode: "insensitive" } },
          ],
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      });
    }),

  list: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().uuid(),
        type: z.enum(["file", "text", "link", "code"]).optional(),
        tag: z.string().optional(),
        sourceBountyId: z.string().uuid().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      await requireWorkspaceAccess(ctx.prisma, input.workspaceId, ctx.userId);

      return ctx.prisma.knowledgeItem.findMany({
        where: {
          workspaceId: input.workspaceId,
          ...(input.type && { type: input.type }),
          ...(input.tag && { tags: { has: input.tag } }),
          ...(input.sourceBountyId && { sourceBountyId: input.sourceBountyId }),
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      });
    }),

  pin: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.prisma.knowledgeItem.findUnique({
        where: { id: input.id },
        include: { workspace: true },
      });
      if (!item || item.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return ctx.prisma.knowledgeItem.update({
        where: { id: input.id },
        data: { isPinned: !item.isPinned },
      });
    }),

  tag: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        tags: z.array(z.string()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.prisma.knowledgeItem.findUnique({
        where: { id: input.id },
        include: { workspace: true },
      });
      if (!item || item.workspace.ownerId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return ctx.prisma.knowledgeItem.update({
        where: { id: input.id },
        data: { tags: input.tags },
      });
    }),
});
