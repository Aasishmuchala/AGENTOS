# AgentOS MVP PRD

## Problem Statement

Starting a business today requires hiring across multiple disciplines — engineering, design, marketing, operations, finance. Each hire costs $50K-$150K/year, takes weeks to onboard, and may not work out. For a solo founder or a small team, this creates an impossible resource gap between having a vision and executing on it. Existing solutions are fragmented: freelance marketplaces (Upwork, Fiverr) handle human work but charge 20% commissions and have no AI integration; AI tools (ChatGPT, Claude) handle individual tasks but provide no project management, persistence, or team coordination; and no platform combines both into a unified operating system for running a business.

AgentOS closes this gap. Founders describe what they need done, and the platform assembles a virtual team — AI agents for routine, repeatable work and human freelancers for creative and strategic challenges — at 1/4 the cost and 10x the speed of traditional hiring.

## Solution

AgentOS is a web platform where startup founders post **bounties** — tasks with clear requirements, budgets, and deadlines. The platform operates on a **separate tracks** model:

- **AI track**: Routine, repeatable work (social media content, code generation, data processing, research) is auto-assigned to specialized AI agents that execute immediately, 24/7.
- **Human track**: Creative and strategic work (branding, system architecture, fundraising strategy, design) is posted to an open marketplace where freelancers browse, claim, and deliver.

All deliverables are **manually reviewed** by the founder — no auto-approval. Revenue comes from AI agent subscriptions (tiered by usage) plus a commission on human bounty payments.

The MVP covers the complete end-to-end flow: sign up, create a workspace, post bounties on either track, have AI agents or freelancers execute them, review deliverables, and pay — with a basic knowledge base that stores everything for future reference.

## User Stories

### Founder — Onboarding & Workspace

1. As a founder, I want to sign up with email or Google OAuth, so that I can get started quickly without creating another password.
2. As a founder, I want to select my role (founder) during sign-up, so that the platform shows me the right experience.
3. As a founder, I want to choose my experience level (guided or power mode), so that the interface matches my technical comfort level.
4. As a founder, I want to create a workspace by naming my business and picking an industry category, so that the platform understands my context.
5. As a founder, I want to see a dashboard with KPI metrics (active bounties, monthly spend, agents running, completion rate), so that I have an at-a-glance view of my business operations.
6. As a founder, I want a sidebar navigation to access all platform sections (dashboard, bounties, agents, team, knowledge base, financials, settings), so that I can move between features quickly.
7. As a founder, I want quick-action buttons on the dashboard (New Bounty, Deploy Agent), so that I can take the most common actions without navigating away.

### Founder — Bounty Creation & Management

8. As a founder, I want to create a bounty with a title, markdown description, category, track (AI or human), deadline, and success criteria, so that executors know exactly what I need.
9. As a founder in guided mode, I want AI to suggest a title, refine my requirements, and propose success criteria based on my plain-English description, so that I can create effective bounties even without project management experience.
10. As a founder in power mode, I want a direct creation form with all fields exposed, so that I can specify exactly what I need without wizard overhead.
11. As a founder, I want to save a bounty as a draft before publishing, so that I can refine it before it goes live.
12. As a founder, I want to set a budget for human-track bounties (with AI-suggested market rates), so that I price work competitively.
13. As a founder, I want to browse my bounties filtered by status (draft, published, in_progress, completed), track (AI, human), and category, so that I can manage my workload efficiently.
14. As a founder, I want to click into a bounty to see its full details, status timeline, deliverables, and comments, so that I can track progress.
15. As a founder, I want to edit a bounty while it's still in draft status, so that I can refine requirements before publishing.
16. As a founder, I want my dashboard KPIs to update as bounties change status, so that I always see accurate metrics.

### Founder — AI Agent Management

17. As a founder, I want to browse an agent marketplace showing agent cards with name, category, rating, tasks completed, and description, so that I can find the right agent for my work.
18. As a founder, I want to filter agents by category (marketing, engineering, design, operations, finance, sales), so that I can narrow down to relevant agents.
19. As a founder, I want to click an agent card to see a detail modal with capabilities and a "Deploy to Workspace" button, so that I can learn about an agent before deploying it.
20. As a founder, I want to deploy an agent to my workspace, so that it becomes available to execute AI-track bounties.
21. As a founder, I want AI-track bounties to be auto-assigned to the best matching deployed agent when published, so that work starts immediately without manual assignment.
22. As a founder, I want to see real-time agent activity in a live feed on my dashboard (what the agent is doing, progress updates), so that I feel in control of AI execution.
23. As a founder, I want to see my deployed agents in a team panel with their current task, status (active/idle), and performance metrics, so that I can manage my AI team.

### Founder — Review & Approval

24. As a founder, I want to receive a notification when deliverables are submitted, so that I can review them promptly.
25. As a founder, I want to see deliverables rendered inline (images, text, code, PDFs, links) in the bounty detail page, so that I can review without downloading files.
26. As a founder, I want to approve a bounty's deliverables, so that the bounty is marked complete and payment is released (human track) or usage is recorded (AI track).
27. As a founder, I want to reject deliverables with written feedback, so that the executor knows what to fix.
28. As a founder, I want rejected bounties to allow the executor to revise and resubmit (up to 2 revision rounds), so that minor issues can be corrected without starting over.
29. As a founder, I want to rate a completed bounty (1-5 stars), so that agent/freelancer quality is tracked over time.
30. As a founder, I want approved deliverables to be automatically stored in my workspace knowledge base, so that I build an institutional memory over time.
31. As a founder, I want to see a status timeline on each bounty showing all state transitions with timestamps, so that I have a clear audit trail.

### Founder — Payments & Financials

32. As a founder, I want to choose a subscription plan (Free, Starter $29/mo, Growth $99/mo, Enterprise $299/mo), so that I can access AI agents at a predictable cost.
33. As a founder, I want a 14-day free trial of the Starter plan, so that I can experience the platform before paying.
34. As a founder, I want my AI task usage to be metered against my plan limits (5/50/300/unlimited), so that I know when I'm approaching my cap.
35. As a founder, I want to be notified when I reach 80% of my AI task limit, so that I can upgrade or manage usage before hitting the cap.
36. As a founder, I want overage AI tasks charged at $0.50/task, so that work doesn't stop when I exceed my limit.
37. As a founder, I want human bounty payments held in escrow when I publish a bounty, so that freelancers trust they'll be paid.
38. As a founder, I want payment to be captured automatically when I approve a bounty (minus platform commission), so that I don't have to manage payouts manually.
39. As a founder, I want to see a financial dashboard showing total spend, budget remaining, AI vs human cost breakdown, and per-agent ROI, so that I can make data-driven decisions about my spending.
40. As a founder, I want to manage my subscription through a Stripe billing portal (upgrade, downgrade, cancel, update payment method), so that I have full control over my billing.

### Freelancer

41. As a freelancer, I want to sign up and select my role (freelancer), so that I see the freelancer experience.
42. As a freelancer, I want to complete my profile with skills, portfolio links, rate range, and availability, so that founders can evaluate my fit.
43. As a freelancer, I want to browse published human-track bounties filtered by category, budget range, and deadline, so that I can find work that matches my skills and rates.
44. As a freelancer, I want to claim a bounty by submitting a short proposal (my approach, estimated delivery time), so that the founder can evaluate my fit before committing.
45. As a freelancer, I want to know when a founder accepts my proposal, so that I can start working.
46. As a freelancer, I want to submit deliverables (files, links, text, code) through the platform, so that everything is tracked and visible to the founder.
47. As a freelancer, I want to receive rejection feedback and revise my deliverables (up to 2 rounds), so that I can address concerns without losing the bounty.
48. As a freelancer, I want to receive payment automatically when the founder approves my work, so that I don't have to chase invoices.
49. As a freelancer, I want to raise a dispute if I believe a rejection is unfair, so that there's a path to resolution.
50. As a freelancer, I want to see my earnings, active bounties, and ratings on a dashboard, so that I can track my performance.

### Knowledge Base

51. As a founder, I want to search my knowledge base with a search bar and filters (type, tag, date, source bounty), so that I can find past deliverables quickly.
52. As a founder, I want knowledge base items displayed as cards with title, preview snippet, source, and date, so that I can scan results efficiently.
53. As a founder, I want to pin important knowledge base items, so that they're always accessible.
54. As a founder, I want to tag knowledge base items, so that I can organize them by topic.

## Implementation Decisions

### Architecture

- **Modular monolith**: Single Next.js application with clean internal module boundaries. Each domain (auth, bounties, agents, workspace, payments, knowledge) is a self-contained module with its own models, services, and API routes.
- **Monolith-first**: One repo, one deploy, one set of environment variables. Modules can be extracted into services later if scale demands it.

### Tech Stack

- **Frontend**: Next.js 14+ (App Router, React Server Components), TypeScript, Tailwind CSS, shadcn/ui, Framer Motion
- **API**: tRPC for internal type-safe calls, REST for Stripe webhooks
- **Database**: PostgreSQL (Neon) with Prisma ORM. UUID primary keys, timestamps, soft deletes.
- **Auth**: Clerk (JWT, email + Google OAuth, role metadata)
- **Payments**: Stripe (Subscriptions, Payment Intents for escrow, Connect for freelancer payouts)
- **AI/LLM**: Vercel AI SDK with OpenAI GPT-4o (general agents) and Anthropic Claude (complex reasoning)
- **Real-time**: Pusher for WebSocket events (agent activity, bounty status changes)
- **Background jobs**: BullMQ with Redis (Upstash) for agent execution, notifications
- **File storage**: S3-compatible (AWS S3 or Cloudflare R2) with signed URLs
- **Email**: Resend for transactional email (notifications, dispute flags)

### Deep Modules

Six modules encapsulate the core domain complexity:

1. **Auth Module** — Clerk integration, role resolution (founder/freelancer/admin), workspace access control. Interface: `getCurrentUser()`, `requireRole(role)`, `requireWorkspaceAccess(workspaceId)`. Handles JWT validation, role metadata sync, middleware protection.

2. **Bounty Engine** — Core domain module. State machine managing the full bounty lifecycle: `draft -> published -> in_progress -> submitted -> in_review -> approved|rejected -> completed|disputed`. Interface: `createBounty()`, `publishBounty()`, `claimBounty()`, `submitDeliverables()`, `reviewBounty(approve|reject)`, `disputeBounty()`. Handles track routing (AI vs human), validation against workspace plan limits, escrow trigger side-effects, revision cycle counting.

3. **Agent Orchestrator** — Agent deployment and execution. Interface: `deployAgent(workspaceId, agentId)`, `executeOnBounty(agentInstanceId, bountyId)`, `streamActivity(agentInstanceId)`. Handles LLM provider routing (OpenAI vs Anthropic based on agent config), prompt engineering per category, streaming responses, deliverable formatting, activity event publishing to Pusher.

4. **Payment Service** — All Stripe complexity. Interface: `createSubscription(plan)`, `createEscrow(bountyId, amount)`, `capturePayment(bountyId)`, `payoutFreelancer(bountyId)`, `getUsage()`, `processWebhook(event)`. Handles subscription lifecycle, escrow hold/capture/refund, Connect onboarding, usage metering against plan limits, commission calculation per tier, webhook idempotency.

5. **Knowledge Store** — Deliverable persistence and search. Interface: `indexDeliverable(bountyId, deliverable)`, `search(workspaceId, query, filters)`, `pinItem(itemId)`, `tagItem(itemId, tags)`. Handles file reference storage, PostgreSQL full-text search via GIN index, auto-indexing on bounty approval.

6. **Workspace Manager** — Workspace CRUD and configuration. Interface: `createWorkspace(name, category)`, `getWorkspace(id)`, `listWorkspaces()`, `updateSettings(settings)`. Handles plan defaults, settings persistence, workspace-scoped queries.

### Database Schema (Core Models)

- **User**: id, clerkId, email, name, role (founder|freelancer|admin), mode (guided|power), plan, stripeCustomerId, freelancerProfile (JSON: skills, portfolio, rate, availability), createdAt, updatedAt, deletedAt
- **Workspace**: id, ownerId (FK User), name, category, plan (free|starter|growth|enterprise), settings (JSON), monthlyAiBudget, monthlyBountySpend, createdAt, updatedAt, deletedAt
- **Agent**: id, name, category (enum), capabilities (JSON[]), provider (openai|anthropic), modelConfig (JSON), avgRating, totalTasks, isPublished, createdAt
- **AgentInstance**: id, workspaceId (FK), agentId (FK), configOverrides (JSON), status (active|idle|removed), createdAt
- **Bounty**: id, workspaceId (FK), title, description (text), track (ai|human), category (enum), budget (decimal, nullable), deadline, successCriteria (JSON[]), status (enum), assignedTo (UUID, nullable), assignedType (agent|freelancer, nullable), revisionCount (int, default 0), escrowId (string, nullable), rating (int, nullable), createdAt, updatedAt, deletedAt
- **Deliverable**: id, bountyId (FK), type (file|text|link|code), content (text), fileUrl (string, nullable), submittedAt
- **Review**: id, bountyId (FK), reviewerId (FK User), rating (int, nullable), feedback (text, nullable), decision (approved|rejected), createdAt
- **Payment**: id, bountyId (FK, nullable), userId (FK), type (subscription|escrow|payout|overage), amount (decimal), status (pending|captured|refunded|failed), stripePaymentIntentId (string, nullable), stripeSubscriptionId (string, nullable), paidTo (UUID, nullable), createdAt
- **KnowledgeItem**: id, workspaceId (FK), title, content (text), type (file|text|link|code), tags (text[]), sourceBountyId (FK Bounty, nullable), isPinned (boolean), createdAt

### Key Indexes

- `bounties(workspaceId, status)` — dashboard queries
- `bounties(track, category, status)` — freelancer marketplace browsing
- `agentInstances(workspaceId, status)` — active agent lookups
- `knowledgeItems(workspaceId)` + GIN index on tags and content — full-text search
- `payments(bountyId, status)` — escrow status checks
- `payments(userId, type, createdAt)` — usage metering queries

### API Routes

**tRPC procedures** (type-safe, internal):
- `workspace.create`, `workspace.get`, `workspace.list`, `workspace.updateSettings`
- `bounty.create`, `bounty.list`, `bounty.get`, `bounty.update`, `bounty.publish`, `bounty.claim`, `bounty.submitDeliverables`, `bounty.review`, `bounty.dispute`
- `agent.list`, `agent.get`, `agent.deploy`, `agent.remove`, `agent.execute`, `agent.activity`
- `payment.createSubscription`, `payment.getUsage`, `payment.getFinancials`
- `knowledge.search`, `knowledge.pin`, `knowledge.tag`
- `user.getProfile`, `user.updateProfile`

**REST endpoints** (external/webhooks):
- `POST /api/webhooks/stripe` — Stripe webhook handler
- `GET /api/health` — Health check

### WebSocket Events (Pusher)

- `bounty:status_changed` — {bountyId, oldStatus, newStatus, timestamp}
- `agent:activity` — {agentId, action, details, timestamp}
- `bounty:deliverable_submitted` — {bountyId, deliverableId, type}
- `workspace:metrics_update` — {spend, activeAgents, activeBounties}

### Subscription Tiers

| Feature | Free | Starter ($29) | Growth ($99) | Enterprise ($299) |
|---|---|---|---|---|
| AI Tasks/month | 5 | 50 | 300 | Unlimited |
| Workspaces | 1 | 2 | 5 | Unlimited |
| Knowledge Base | 100 MB | 1 GB | 10 GB | 100 GB |
| Bounty Commission | 15% | 10% | 8% | 5% |
| Support | Community | Email | Priority | Dedicated |

### Bounty State Machine

```
draft --> published --> in_progress --> submitted --> in_review
                                                        |
                                          approved ------+------ rejected
                                             |                      |
                                          completed           (revision <=2?)
                                                              /           \
                                                         yes: in_progress  no: disputed
```

### Pre-built AI Agents (MVP)

1. **Content Writer** (marketing) — Blog posts, social media content, email campaigns, ad copy. Uses GPT-4o with marketing-optimized system prompt.
2. **Code Assistant** (engineering) — Code generation, bug analysis, documentation, test writing. Uses Claude for complex reasoning.
3. **Research Analyst** (operations) — Market research, competitor analysis, data compilation, report generation. Uses GPT-4o with web search tools.
4. **Data Processor** (operations) — Spreadsheet processing, data entry, data transformation, report formatting. Uses GPT-4o with structured output.

### Escrow Payment Flow (Human Track)

1. Founder publishes bounty → Stripe Payment Intent created (amount = budget + commission), funds authorized but not captured
2. Freelancer claims bounty, founder accepts → escrow confirmed
3. Freelancer submits deliverables
4. Founder approves → Stripe captures payment. Platform commission deducted. Remainder transferred to freelancer via Connect.
5. Founder rejects → freelancer revises (up to 2x). On 3rd rejection or dispute → funds held pending resolution.
6. Dispute → admin reviews out-of-band (email notification). Admin can release to freelancer or refund to founder.

### Design Direction

- Dark mode default with light mode option
- Design philosophy: Notion (clean workspace) + Figma (visual canvas) + Trading Dashboard (real-time feeds)
- shadcn/ui component library as foundation
- Framer Motion for page transitions and micro-interactions

## Testing Decisions

### What makes a good test

Tests verify **behavior through public interfaces**, not implementation details. A test should survive an internal refactor without breaking. Tests describe _what_ the system does ("founder can approve a bounty and payment is captured"), not _how_ it does it internally.

### Modules to test

1. **Bounty Engine** (critical) — State machine transitions are the core domain logic. Test every valid transition, every invalid transition, revision cycle limits, track-specific behavior (AI auto-assign vs human claim). Test through tRPC procedures.

2. **Payment Service** (critical) — Money flows must be correct. Test subscription creation, escrow hold/capture/refund, usage metering against plan limits, commission calculation per tier. Mock Stripe at the SDK boundary.

3. **Agent Orchestrator** (important) — Test agent deployment, bounty execution triggering, deliverable submission. Mock LLM providers at the API boundary. Test activity event publishing.

4. **Auth middleware** (important) — Test protected route access, role-based access (founder vs freelancer vs unauthenticated), workspace ownership checks. Mock Clerk at the SDK boundary.

5. **Knowledge Store** (moderate) — Test auto-indexing on approval, search relevance, pin/tag operations. Test through tRPC procedures against a real test database.

### Testing approach

- **Integration tests** through tRPC procedures hitting a real test database (PostgreSQL)
- **Mock at system boundaries only**: Stripe SDK, LLM provider APIs, Clerk SDK, Pusher
- **No mocking internal modules** — if Bounty Engine calls Payment Service, let both run
- **Vitest** as test runner
- **TDD workflow**: RED (one test) -> GREEN (minimal implementation) -> repeat. Vertical slices, not horizontal batches.

## Out of Scope

The following are explicitly **not** in the MVP:

- **Goal decomposition engine** — Natural language goal to bounty breakdown (v2)
- **Visual task graph** — React Flow node-based dependency visualization (v2)
- **Custom agent builder** — Users creating and publishing their own agents (v3)
- **Multi-agent collaboration** — Agent chaining, parallel execution, shared context (v3)
- **Advanced financial analytics** — Budget forecasting, CSV/PDF export (v3)
- **External REST API** — Programmatic access with API keys (v3)
- **Multi-founder workspaces** — Team collaboration with role-based permissions (v3)
- **Admin panel UI** — Dedicated admin dashboard for platform management (v2)
- **In-app dispute resolution** — Full mediation workflow (v2; MVP uses email flags)
- **Freelancer vetting/approval** — Marketplace is open; vetting is post-MVP
- **Mobile app** — Responsive web only for MVP
- **RAG for agent context** — Agents pulling from knowledge base during execution (v2)
- **White-label workspaces** — Custom branding per workspace (v3)
- **Webhook API for integrations** — External event subscriptions (v3)

## Further Notes

### Deployment

- Vercel for frontend + API + edge functions
- Railway for BullMQ background workers (agent execution, notification dispatch)
- Neon for PostgreSQL (autoscaling)
- Upstash for Redis (BullMQ queues, rate limiting, caching)
- AWS S3 for file storage (deliverables)
- Target infra cost at scale phase 1 (0-1K users): ~$100-300/mo

### Security Considerations

- All API endpoints require Clerk JWT authentication
- Workspace-scoped queries prevent cross-tenant data access
- Stripe webhook signature verification
- File uploads use signed URLs (never pass through the app server)
- Rate limiting per plan tier (Redis sliding window)
- Input sanitization on all user-provided markdown (XSS prevention)

### Migration Path

The modular monolith is designed for extraction. When scale demands it:
- Agent execution workers → separate service connected via Redis pub/sub
- Payment processing → separate service with its own database
- Real-time events → dedicated WebSocket server
- Each extraction requires minimal refactoring due to clean module interfaces
