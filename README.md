# AgentOS

The Operating System for AI-Powered Businesses. A platform where startup founders build and run entire businesses using a hybrid workforce of AI agents and human freelancers — at 1/4 the cost of traditional hiring.

## What this is

Founders post **bounties** — tasks with requirements, budgets, and deadlines. The platform routes them onto two tracks:

- **AI track**: routine work (social posts, code generation, research, data entry) auto-assigned to specialized AI agents that execute 24/7
- **Human track**: creative/strategic work (branding, architecture, fundraising, design) posted to an open freelancer marketplace

All deliverables are manually reviewed by the founder. Approved work is auto-indexed into a searchable workspace knowledge base. Revenue comes from AI subscription tiers + a commission on human bounties.

Full product spec: [`plans/MVP-PRD.md`](plans/MVP-PRD.md). Phase breakdown: [`plans/agentos.md`](plans/agentos.md).

## What's built

**93 tests, 93 passing.** Backend complete via strict test-driven development:

| Module | Tests | Description |
|---|---|---|
| Workspace | 6 | CRUD with ownership enforcement |
| Bounty Engine | 31 | Full state machine (draft → published → in_progress → submitted → approved/rejected → completed/disputed), auto-assignment, revision cycles |
| Agent Orchestrator | 8 | Marketplace (4 seeded agents), deployment, auto-assignment by category |
| Agent Executor | 6 | LLM execution with injectable provider (deep module) |
| Goal Decomposer | 9 | Natural language → structured bounty plan via LLM |
| Freelancer Flow | 9 | Browse, claim with proposal, founder accepts, deliverable submission |
| Payment Service | 7 | Usage metering, plan limits, financial dashboard |
| Knowledge Store | 12 | Auto-indexing on bounty approval, search/list/pin/tag |
| User Resolver | 5 | Atomic Clerk sync via upsert (race-safe) |
| Stripe Webhook | 8 | Idempotent plan sync via DB unique constraint |

**Six deep modules** encapsulate the domain complexity behind simple interfaces — each tested end-to-end through its public contract.

## Stack

- **Framework**: Next.js 16 (App Router, RSC)
- **Language**: TypeScript (strict)
- **API**: tRPC 11 (type-safe internal) + REST (webhooks)
- **Database**: PostgreSQL via Prisma 7
- **Auth**: Clerk (resolver implemented, route middleware pending)
- **Payments**: Stripe (webhook handler implemented, HTTP route pending)
- **LLM**: Injectable `LLMProvider` interface (OpenAI/Anthropic adapters pending)
- **Tests**: Vitest, integration-style against a real test Postgres

## Getting started

```bash
# Install
npm install

# Set up Postgres (assumes local postgres@14)
createdb agentos_dev
createdb agentos_test

# Push schema
DATABASE_URL="postgresql://localhost:5432/agentos_test" npx prisma db push
npx prisma generate

# Run tests
npm test

# Dev server (once UI is wired)
npm run dev
```

Required environment: `DATABASE_URL`. See `.env.test` for the test database URL.

## Architecture

Modular monolith — single Next.js app with clean internal module boundaries. Each domain module owns its models, services, and tRPC procedures. No module reaches into another's database tables; they communicate through typed interfaces.

```
src/
├── app/                     # Next.js routes (UI pending)
├── server/
│   ├── trpc.ts              # Context, procedures, middleware
│   ├── routers/             # tRPC routers per domain
│   │   ├── workspace.ts
│   │   ├── bounty.ts
│   │   ├── agent.ts
│   │   ├── knowledge.ts
│   │   ├── goal.ts
│   │   └── payment.ts
│   └── services/            # Deep modules
│       ├── agentExecutor.ts
│       ├── goalDecomposer.ts
│       ├── userResolver.ts
│       └── stripeWebhook.ts
├── lib/prisma.ts
└── __tests__/integration/   # Tests against real DB
prisma/schema.prisma         # Data model
plans/                       # PRD + phase plan
```

## TDD discipline

Every commit follows a strict RED → GREEN → REFACTOR cycle:

- Tests are written **before** implementation, one at a time
- Tests exercise **public interfaces** (tRPC procedures, service functions), never internals
- External boundaries are mocked at their edge — Stripe SDK, LLM providers, Clerk SDK
- No mocks of internal modules: when Bounty Engine calls Payment Service, both run for real in tests
- The test DB is the real dependency — cleaned between tests

## What's left

Backend logic is complete. Remaining work is boundary wiring:

- [ ] Clerk middleware in Next.js routes (use `resolveClerkUser`)
- [ ] OpenAI + Anthropic adapters implementing `LLMProvider`
- [ ] Stripe webhook HTTP route (call `processStripeWebhook`)
- [ ] BullMQ worker for async `executeBountyWithAgent`
- [ ] Pusher WebSocket publisher for real-time feeds
- [ ] Next.js App Router UI with tRPC client

## Commits

```
be1f7c0 feat: Stripe webhook handler with idempotency + plan sync (TDD, 93 tests)
3df2681 feat: Clerk user resolver — atomic upsert with sync + race safety (TDD, 85 tests)
67582ff feat: goal decomposition — natural language → structured bounty plan (TDD, 80 tests)
46c9ead feat: knowledge base + auto-indexing on bounty approval (TDD, 70 tests)
e15fd50 feat: agent executor — LLM execution with injectable provider (TDD, 58 tests)
3dc5694 feat: payment service — usage metering, financials, plan limit enforcement (TDD, 52 tests)
4a68ad3 feat: freelancer flow — claim, accept, browse available bounties (TDD, 45 tests)
d79ff5e feat: agent marketplace + auto-assignment on AI bounty publish (TDD, 36 tests)
97e3cba feat: scaffold AgentOS with workspace + bounty engine (TDD, 25 tests)
```
