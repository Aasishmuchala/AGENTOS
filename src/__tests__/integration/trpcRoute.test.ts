import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { randomUUID } from "crypto";
import { cleanDatabase } from "../helpers";
import { prisma } from "@/lib/prisma";
import { createTRPCHandler } from "@/server/trpcHandler";
import type { TokenVerifier } from "@/server/auth";

/**
 * End-to-end smoke test for the tRPC HTTP boundary. Exercises the full stack:
 * raw Request → auth adapter → tRPC router → procedure → DB. Clerk JWT verify
 * is mocked at the boundary; everything else is real.
 *
 * These complement the unit-level adapter tests in `auth.test.ts`; they exist
 * to catch wiring regressions (wrong endpoint, missing headers, superjson
 * transformer misconfigured, protectedProcedure not triggering).
 *
 * Uses tRPC's batched POST protocol: `?batch=1` with body `{"0":{"json":...}}`
 * and array-shaped responses `[{"result":{"data":{"json":...}}}]`.
 */

function batchedPost(
  path: string,
  input: unknown,
  headers: Record<string, string> = {}
) {
  return new Request(`http://localhost/api/trpc/${path}?batch=1`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ "0": { json: input } }),
  });
}

/** Queries go via GET in tRPC's fetch adapter; input is URL-encoded JSON. */
function batchedGet(
  path: string,
  input: unknown,
  headers: Record<string, string> = {}
) {
  const inputParam = encodeURIComponent(JSON.stringify({ "0": { json: input } }));
  return new Request(
    `http://localhost/api/trpc/${path}?batch=1&input=${inputParam}`,
    { method: "GET", headers }
  );
}

type BatchedSuccess<T> = Array<{ result: { data: { json: T } } }>;
type BatchedError = Array<{ error: { json: { data: { code: string; httpStatus: number } } } }>;

describe("tRPC HTTP route (createTRPCHandler)", () => {
  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  it("public procedure (agent.list) succeeds without auth", async () => {
    const handler = createTRPCHandler({
      verifyToken: vi.fn(async () => {
        throw new Error("should not be called for public procedures");
      }),
    });

    const res = await handler(batchedGet("agent.list", {}));

    expect(res.status).toBe(200);
    const body = (await res.json()) as BatchedSuccess<unknown[]>;
    expect(body[0].result.data.json).toEqual([]);
  });

  it("protected procedure without auth → UNAUTHORIZED", async () => {
    const verifier = vi.fn(async () => {
      throw new Error("not called: no token present");
    });
    const handler = createTRPCHandler({ verifyToken: verifier });

    const res = await handler(
      batchedPost("workspace.create", { name: "Unauthorized WS", category: "tech" })
    );

    // tRPC fetch adapter promotes a single batched call's status to the HTTP response.
    expect(res.status).toBe(401);
    const body = (await res.json()) as BatchedError;
    expect(body[0].error.json.data.code).toBe("UNAUTHORIZED");
    expect(verifier).not.toHaveBeenCalled();
    expect(await prisma.workspace.count()).toBe(0);
  });

  it("protected procedure with valid Bearer token → 200 and DB effect", async () => {
    const clerkId = `clerk_${randomUUID()}`;
    const verifier: TokenVerifier = vi.fn(async () => ({
      sub: clerkId,
      email: "ceo@example.com",
      name: "CEO",
    }));
    const handler = createTRPCHandler({ verifyToken: verifier });

    const res = await handler(
      batchedPost(
        "workspace.create",
        { name: "My Workspace", category: "saas" },
        { authorization: "Bearer fake.jwt" }
      )
    );

    expect(res.status).toBe(200);
    expect(verifier).toHaveBeenCalledWith("fake.jwt");

    const workspaces = await prisma.workspace.findMany();
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0].name).toBe("My Workspace");

    const user = await prisma.user.findUnique({ where: { clerkId } });
    expect(user?.email).toBe("ceo@example.com");
    expect(workspaces[0].ownerId).toBe(user?.id);
  });
});
