// tRPC HTTP handler factory.
//
// Split out from `src/app/api/trpc/[trpc]/route.ts` so tests can inject a fake
// verifier. The route file is a ~10-line composition that binds the real
// Clerk verifier; all logic worth testing lives here or in `auth.ts`.

import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "@/server/routers";
import { createContextFromRequest, type TokenVerifier } from "@/server/auth";

export function createTRPCHandler(opts: { verifyToken: TokenVerifier }) {
  return async function handler(req: Request): Promise<Response> {
    return fetchRequestHandler({
      endpoint: "/api/trpc",
      req,
      router: appRouter,
      createContext: () => createContextFromRequest(req, opts),
    });
  };
}
