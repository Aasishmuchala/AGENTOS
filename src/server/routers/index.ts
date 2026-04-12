import { router } from "@/server/trpc";
import { workspaceRouter } from "./workspace";
import { bountyRouter } from "./bounty";
import { agentRouter } from "./agent";
import { paymentRouter } from "./payment";

export const appRouter = router({
  workspace: workspaceRouter,
  bounty: bountyRouter,
  agent: agentRouter,
  payment: paymentRouter,
});

export type AppRouter = typeof appRouter;
