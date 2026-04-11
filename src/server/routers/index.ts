import { router } from "@/server/trpc";
import { workspaceRouter } from "./workspace";
import { bountyRouter } from "./bounty";

export const appRouter = router({
  workspace: workspaceRouter,
  bounty: bountyRouter,
});

export type AppRouter = typeof appRouter;
