// Next.js Route Handler that exposes the tRPC app router over HTTP.
//
// This file is a thin composition: it instantiates the production Clerk
// verifier and hands it to `createTRPCHandler`. All logic under test lives in
// `trpcHandler.ts` and `auth.ts`.
//
// NOTE: For production, the Clerk session JWT template must be configured to
// include `email` and `name` claims. Without them, `resolveClerkUser` gets
// empty strings and user records will have blank fields. (See Clerk dashboard
// → JWT Templates.)

import { verifyToken } from "@clerk/backend";
import { createTRPCHandler } from "@/server/trpcHandler";
import type { TokenVerifier } from "@/server/auth";

const clerkVerifier: TokenVerifier = async (token) => {
  const claims = await verifyToken(token, {
    secretKey: process.env.CLERK_SECRET_KEY!,
  });
  return {
    sub: claims.sub as string,
    email: (claims as unknown as { email?: string }).email ?? "",
    name: (claims as unknown as { name?: string }).name ?? "",
  };
};

const handler = createTRPCHandler({ verifyToken: clerkVerifier });

export { handler as GET, handler as POST };
