import { router } from "@/server/trpc";
import { workspaceRouter } from "./workspace";
import { bountyRouter } from "./bounty";
import { agentRouter } from "./agent";
import { paymentRouter } from "./payment";
import { knowledgeRouter } from "./knowledge";
import { goalRouter } from "./goal";

export const appRouter = router({
  workspace: workspaceRouter,
  bounty: bountyRouter,
  agent: agentRouter,
  payment: paymentRouter,
  knowledge: knowledgeRouter,
  goal: goalRouter,
});

export type AppRouter = typeof appRouter;
