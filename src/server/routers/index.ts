import { router } from "@/server/trpc";
import { workspaceRouter } from "./workspace";
import { bountyRouter } from "./bounty";
import { agentRouter } from "./agent";

export const appRouter = router({
  workspace: workspaceRouter,
  bounty: bountyRouter,
  agent: agentRouter,
});

export type AppRouter = typeof appRouter;
