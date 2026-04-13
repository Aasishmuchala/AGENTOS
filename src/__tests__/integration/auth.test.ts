import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { randomUUID } from "crypto";
import { cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";
import {
  createContextFromRequest,
  type TokenVerifier,
  type VerifiedClaims,
} from "@/server/auth";

/**
 * Auth adapter boundary tests.
 *
 * The deep module `createContextFromRequest(req, { verifyToken })` is the sole
 * place where a Clerk-signed session becomes a DB-backed `Context.userId`.
 * Clerk's JWT verification (the crypto side) is mocked at the boundary; the DB
 * side (resolveClerkUser) runs for real against the test Postgres.
 *
 * Token shape we treat as truth after verification: { sub, email, name } — we
 * rely on the Clerk session template to include email/name, so one verify call
 * is enough (no follow-up users.getUser call). Production code passes the real
 * Clerk verifyToken wrapper that guarantees this shape.
 */

function fakeVerifier(claims: VerifiedClaims): TokenVerifier {
  return vi.fn(async () => claims);
}

function reqWith(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/trpc/whatever", { headers });
}

describe("createContextFromRequest", () => {
  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  it("valid Authorization: Bearer token → Context.userId populated, User upserted", async () => {
    const clerkId = `clerk_${randomUUID()}`;
    const verifier = fakeVerifier({
      sub: clerkId,
      email: "founder@example.com",
      name: "Jane Founder",
    });

    const ctx = await createContextFromRequest(
      reqWith({ authorization: "Bearer fake.jwt.token" }),
      { verifyToken: verifier }
    );

    expect(ctx.userId).toBeTruthy();
    expect(verifier).toHaveBeenCalledWith("fake.jwt.token");

    const user = await prisma.user.findUnique({ where: { id: ctx.userId! } });
    expect(user?.clerkId).toBe(clerkId);
    expect(user?.email).toBe("founder@example.com");
    expect(user?.name).toBe("Jane Founder");
  });

  it("missing Authorization header and no session cookie → userId null, no DB write", async () => {
    const verifier = fakeVerifier({ sub: "never_called", email: "x", name: "x" });

    const ctx = await createContextFromRequest(reqWith({}), { verifyToken: verifier });

    expect(ctx.userId).toBeNull();
    expect(verifier).not.toHaveBeenCalled();
    expect(await prisma.user.count()).toBe(0);
  });

  it("malformed Authorization (no 'Bearer' prefix) → userId null, verifier not called", async () => {
    const verifier = fakeVerifier({ sub: "never_called", email: "x", name: "x" });

    const ctx = await createContextFromRequest(
      reqWith({ authorization: "just-a-raw-token-no-scheme" }),
      { verifyToken: verifier }
    );

    expect(ctx.userId).toBeNull();
    expect(verifier).not.toHaveBeenCalled();
    expect(await prisma.user.count()).toBe(0);
  });

  it("verifyToken throws (expired/invalid JWT) → userId null, no DB write", async () => {
    const verifier: TokenVerifier = vi.fn(async () => {
      throw new Error("jwt expired");
    });

    const ctx = await createContextFromRequest(
      reqWith({ authorization: "Bearer expired.jwt.token" }),
      { verifyToken: verifier }
    );

    expect(ctx.userId).toBeNull();
    expect(verifier).toHaveBeenCalled();
    expect(await prisma.user.count()).toBe(0);
  });

  it("two requests for the same user → no duplicate User row (idempotent via resolver)", async () => {
    const clerkId = `clerk_${randomUUID()}`;
    const verifier = fakeVerifier({
      sub: clerkId,
      email: "same@example.com",
      name: "Same Person",
    });

    const first = await createContextFromRequest(
      reqWith({ authorization: "Bearer token1" }),
      { verifyToken: verifier }
    );
    const second = await createContextFromRequest(
      reqWith({ authorization: "Bearer token2" }),
      { verifyToken: verifier }
    );

    expect(first.userId).toBe(second.userId);
    expect(await prisma.user.count()).toBe(1);
  });

  it("falls back to __session cookie when Authorization header absent", async () => {
    const clerkId = `clerk_${randomUUID()}`;
    const verifier = fakeVerifier({
      sub: clerkId,
      email: "cookie@example.com",
      name: "Cookie User",
    });

    const ctx = await createContextFromRequest(
      reqWith({ cookie: "__session=cookie.jwt.token; other=foo" }),
      { verifyToken: verifier }
    );

    expect(ctx.userId).toBeTruthy();
    expect(verifier).toHaveBeenCalledWith("cookie.jwt.token");

    const user = await prisma.user.findUnique({ where: { id: ctx.userId! } });
    expect(user?.clerkId).toBe(clerkId);
  });

  it("populated Context includes prisma so downstream procedures can query", async () => {
    const verifier = fakeVerifier({ sub: "x", email: "x@x.com", name: "x" });

    const ctx = await createContextFromRequest(reqWith({}), { verifyToken: verifier });

    expect(ctx.prisma).toBe(prisma);
  });
});
