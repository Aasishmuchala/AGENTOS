import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { prisma } from "@/lib/prisma";
import type { LLMProvider } from "./services/agentExecutor";

export type Context = {
  prisma: typeof prisma;
  userId: string | null;
  llm?: LLMProvider;
};

export function createContext(overrides?: Partial<Context>): Context {
  return {
    prisma,
    userId: null,
    ...overrides,
  };
}

const t = initTRPC.context<Context>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.userId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({ ctx: { ...ctx, userId: ctx.userId } });
});
