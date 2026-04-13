// Deep module — resolves a verified Clerk session to a User record.
// Clerk's SDK handles JWT verification; this module handles the DB side:
// first-seen creation, email/name sync, race-condition safety.

import { prisma } from "@/lib/prisma";

export type ClerkUser = {
  clerkId: string;
  email: string;
  name: string;
};

export type ResolvedUser = {
  id: string;
  clerkId: string;
  email: string;
  name: string;
};

/**
 * Upsert on `clerkId` handles all five tested invariants atomically:
 *   - First-seen: create
 *   - Known: return existing
 *   - Email changed: update (via `update` branch)
 *   - Name changed: update (via `update` branch)
 *   - Concurrent first-seen: DB constraint on `clerkId` serializes the upsert
 *     at the DB level, so exactly one row is created.
 */
export async function resolveClerkUser(input: ClerkUser): Promise<ResolvedUser> {
  const user = await prisma.user.upsert({
    where: { clerkId: input.clerkId },
    create: {
      clerkId: input.clerkId,
      email: input.email,
      name: input.name,
    },
    update: {
      email: input.email,
      name: input.name,
    },
  });

  return {
    id: user.id,
    clerkId: user.clerkId,
    email: user.email,
    name: user.name,
  };
}
