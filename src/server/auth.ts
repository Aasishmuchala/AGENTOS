// Auth adapter — turns an incoming `Request` into a tRPC `Context`.
//
// Design: Next.js 16 deprecates middleware (renamed to proxy) and actively
// recommends authenticating at the data-access boundary rather than at the
// request edge (see proxy.md: "Always verify authentication and authorization
// inside each Server Function rather than relying on Proxy alone"). This
// adapter is that boundary.
//
// The JWT verifier is dependency-injected (same pattern as the LLMProvider on
// goalDecomposer). Tests pass a fake; production passes a Clerk-backed
// verifier that uses @clerk/backend. This keeps Clerk's network and crypto
// surface out of the unit-tested code path.

import { prisma } from "@/lib/prisma";
import { resolveClerkUser } from "@/server/services/userResolver";
import type { Context } from "@/server/trpc";

export type VerifiedClaims = {
  sub: string;   // Clerk user ID
  email: string;
  name: string;
};

export type TokenVerifier = (token: string) => Promise<VerifiedClaims>;

function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return null;
  return token;
}

function extractSessionCookie(req: Request): string | null {
  const cookieHeader = req.headers.get("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === "__session" && rest.length > 0) {
      return rest.join("=");
    }
  }
  return null;
}

export async function createContextFromRequest(
  req: Request,
  opts: { verifyToken: TokenVerifier }
): Promise<Context> {
  const token = extractBearerToken(req) ?? extractSessionCookie(req);

  if (!token) {
    return { prisma, userId: null };
  }

  let claims: VerifiedClaims;
  try {
    claims = await opts.verifyToken(token);
  } catch {
    // Invalid/expired tokens degrade to anonymous — `protectedProcedure`
    // rejects with UNAUTHORIZED at the tRPC layer.
    return { prisma, userId: null };
  }

  const user = await resolveClerkUser({
    clerkId: claims.sub,
    email: claims.email,
    name: claims.name,
  });

  return { prisma, userId: user.id };
}
