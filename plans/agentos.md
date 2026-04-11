# Plan: AgentOS Platform

> Source PRD: AgentOS Platform Design v1.0 (April 2026)

## Architectural decisions

Durable decisions that apply across all phases:

- **Architecture**: Modular monolith — single Next.js app with clean internal module boundaries (bounties, agents, workspace, payments). Each domain owns its models, services, and API routes.
- **Routes (pages)**:
  - `/` — Landing / marketing
  - `/dashboard` — Founder home (KPI strip, task graph preview, activity feed)
  - `/bounties` — List, create, detail views
  - `/bounties/[id]` — Bounty detail + review
  - `/agents` — Agent marketplace grid
  - `/workspace/[id]` — Workspace hub (graph, team, knowledge, financials)
  - `/workspace/[id]/graph` — Full-canvas task graph
  - `/workspace/[id]/knowledge` — Knowledge base search
  - `/workspace/[id]/financials` — Financial dashboard
  - `/goals` — Goal composer
  - `/freelancer` — Freelancer dashboard
  - `/freelancer/bounties` — Browse available bounties
  - `/settings` — User + workspace settings
- **Routes (API)**: tRPC for internal type-safe calls, REST for webhooks/external. All under `/api/`.
  - `/api/trpc/[trpc]` — tRPC handler
  - `/api/bounties/**` — Bounty REST endpoints
  - `/api/agents/**` — Agent REST endpoints
  - `/api/workspaces/**` — Workspace REST endpoints
  - `/api/webhooks/stripe` — Stripe webhook handler
- **Schema**: PostgreSQL (Neon) with Prisma ORM. UUID primary keys, timestamps (createdAt, updatedAt), soft deletes (deletedAt).
  - Core models: User, Workspace, Agent, AgentInstance, Bounty, Deliverable, Review, Payment, KnowledgeItem, Goal
- **Auth**: Clerk (JWT, OAuth, role-based: founder | freelancer | admin)
- **Payments**: Stripe — subscriptions (AI plans), payment intents (escrow), Connect (freelancer payouts)
- **Real-time**: Pusher or Ably for WebSocket events (bounty status, agent activity, metrics)
- **AI/LLM**: Vercel AI SDK, OpenAI GPT-4o (general agents), Anthropic Claude (complex reasoning)
- **Stack**: Next.js 14+ (App Router, RSC), TypeScript, Tailwind CSS, shadcn/ui, React Flow (graph), Recharts (charts), Framer Motion (animations), BullMQ (job queues), Redis (Upstash)
- **Design**: Dark mode default, light mode option. Notion + Figma + Trading Dashboard aesthetic.

---

## Phase 1: Auth + Workspace Shell

**User stories**: Founder sign-up, role selection, workspace creation, dashboard shell

### What to build

A founder can sign up (email or Google OAuth via Clerk), select their role (founder or freelancer), and choose their experience level (guided or power mode). Upon sign-up, they create their first workspace by naming their business/project and picking an industry category. They land on a dashboard shell with sidebar navigation, a KPI strip showing empty-state metrics (active bounties: 0, spend: $0, agents: 0, completion rate: 0%), and quick-action buttons (New Bounty, Deploy Agent, Set Goal). Freelancer sign-up creates a profile page instead.

This phase establishes the User and Workspace Prisma models, Clerk auth integration, and the app shell layout that all subsequent phases build into.

### Acceptance criteria

- [ ] Founder can sign up via Clerk and select role (founder/freelancer)
- [ ] Founder can create a workspace with name and industry category
- [ ] Dashboard renders with sidebar nav, KPI strip (empty states), and quick-action buttons
- [ ] Freelancer sign-up flow creates a profile stub
- [ ] User and Workspace models exist in Prisma with correct fields
- [ ] Protected routes redirect unauthenticated users to sign-in
- [ ] Guided vs power mode preference is persisted in user settings

---

## Phase 2: Bounty CRUD (Founder)

**User stories**: Bounty creation (guided + power mode), listing, filtering, detail view

### What to build

A founder can create a bounty by providing title, description (markdown), category (marketing/engineering/design/ops/finance/sales), track (AI or human), budget (human track only), deadline, and success criteria. Guided mode walks non-technical founders through a wizard with AI-assisted suggestions; power mode provides a direct form. Bounties start as drafts and can be published. The bounty list view supports filtering by status, track, and category. The bounty detail page renders the description, requirements, and success criteria in a two-column layout.

This phase adds the Bounty model to Prisma, tRPC routes for CRUD, and the bounty UI pages.

### Acceptance criteria

- [ ] Founder can create a bounty (draft or published) with all required fields
- [ ] Bounty list view displays bounties filtered by status, track, and category
- [ ] Bounty detail page renders markdown description and success criteria
- [ ] Guided mode wizard assists with title, requirements, and success criteria suggestions
- [ ] Power mode provides a direct creation form
- [ ] Bounty status transitions: draft → published
- [ ] Dashboard KPI strip reflects active bounty count

---

## Phase 3: AI Agent Execution

**User stories**: Agent marketplace browsing, agent deployment, AI bounty auto-assignment and execution

### What to build

Founders browse an agent marketplace — a grid of agent cards showing name, category badge, rating, tasks completed, and short description. They can filter by category. Clicking an agent opens a detail modal with capabilities and a "Deploy to Workspace" button. When an AI-track bounty is published, the platform auto-assigns the best matching agent. The agent executes the task via LLM (OpenAI/Anthropic), streams progress via WebSocket, and submits deliverables (text output or file references). The founder sees real-time agent activity in a live feed on the dashboard.

This phase adds Agent, AgentInstance models, 3-4 pre-built agents (copywriting, code generation, research, data processing), LLM integration via Vercel AI SDK, and WebSocket activity feeds.

### Acceptance criteria

- [ ] Agent marketplace displays a filterable grid of pre-built agents
- [ ] Founder can deploy an agent to their workspace
- [ ] Publishing an AI-track bounty auto-assigns a matching agent
- [ ] Agent executes via LLM and submits deliverables
- [ ] Real-time agent activity streams to the dashboard via WebSocket
- [ ] Agent cards show rating, tasks completed, and category
- [ ] Team panel shows deployed agents with current task and status

---

## Phase 4: Founder Review + Approval

**User stories**: Deliverable review, approve/reject with feedback, rating, knowledge base indexing

### What to build

When an agent or freelancer submits deliverables, the founder receives a notification. The bounty detail page shows a deliverables viewer with inline preview for images, PDFs, code, and text. The founder can approve (releasing payment / completing the bounty), reject with feedback (triggering a revision), or request changes. Approved bounties collect a 1-5 star rating. Approved deliverables are automatically indexed into the workspace knowledge base. The bounty status timeline visualizes all transitions.

This phase adds Deliverable and Review models, the review UI controls, rating collection, and basic knowledge base auto-indexing.

### Acceptance criteria

- [ ] Deliverables render inline (images, text, code, links)
- [ ] Founder can approve a bounty — status moves to completed
- [ ] Founder can reject with feedback — status moves to rejected, executor can revise
- [ ] Rating (1-5) is collected on approval
- [ ] Approved deliverables are auto-indexed into knowledge base
- [ ] Status timeline shows all bounty state transitions
- [ ] Dashboard completion rate KPI updates

---

## Phase 5: Human Freelancer Flow

**User stories**: Freelancer profile, bounty browsing, claiming, deliverable submission, revision cycles, disputes

### What to build

Freelancers complete their profile (skills, portfolio links, rate range, availability). They browse published human-track bounties filtered by category, budget range, and deadline. They claim a bounty by submitting a short proposal (approach, estimated delivery). The founder accepts a proposal — work begins. The freelancer submits deliverables through the platform (files, links, text, code). If rejected, the freelancer can revise up to 2 times. If a rejection is contested, a basic dispute flow flags it for platform review.

This phase extends the User model with freelancer fields, adds proposal/claim flow to bounties, and builds the freelancer-facing UI.

### Acceptance criteria

- [ ] Freelancer can complete a profile with skills, portfolio, rate, and availability
- [ ] Freelancer can browse human-track bounties with filters
- [ ] Freelancer can claim a bounty with a proposal
- [ ] Founder can accept/reject proposals
- [ ] Freelancer can submit deliverables (files, links, text)
- [ ] Revision cycle works (max 2 rounds)
- [ ] Dispute flow flags contested rejections for platform review

---

## Phase 6: Payments (Stripe)

**User stories**: Subscription plans, AI task metering, bounty escrow, freelancer payouts, financial dashboard

### What to build

Founders select a subscription plan (Free: 5 AI tasks/mo, Starter $29: 50 tasks, Growth $99: 300 tasks, Enterprise $299: unlimited). Stripe handles subscription billing via Checkout and the billing portal. AI task usage is metered against plan limits with overage at $0.50/task. For human-track bounties, payment is authorized via Stripe Payment Intents (escrow) when the bounty is published. On approval, payment is captured minus platform commission (5-15% by tier). Freelancers are paid via Stripe Connect. The financial dashboard shows real-time spend, budget remaining, AI vs human cost breakdown, and per-agent/freelancer ROI.

This phase adds Payment model, Stripe integration (subscriptions, escrow, Connect), webhook handlers, usage metering, and the financial dashboard UI.

### Acceptance criteria

- [ ] Founder can subscribe to a plan via Stripe Checkout
- [ ] AI task usage is metered and enforced against plan limits
- [ ] Human bounty payment is held in escrow on publish
- [ ] Payment is captured on approval, released to freelancer via Connect
- [ ] Platform commission is deducted per tier
- [ ] Financial dashboard shows spend, budget, cost breakdown
- [ ] Stripe webhook handler processes subscription and payment events

---

## Phase 7: Goal Decomposition + Task Graph

**User stories**: Natural language goal input, AI bounty breakdown, dependency graph, React Flow visualization

### What to build

Founders describe a high-level goal in natural language (e.g., "Launch a landing page for my SaaS product"). The execution engine analyzes the goal, identifies required skills, and proposes a breakdown into bounties with track assignments (AI vs human), budgets, deadlines, and a dependency DAG. The founder reviews the proposed plan in a visual preview, adjusts parameters, and launches. The full-canvas task graph (React Flow) shows all workspace bounties as card nodes connected by dependency edges, color-coded by status and track. Toolbar includes zoom, filter, auto-layout, and add-bounty controls.

This phase adds the Goal model, AI-powered decomposition logic, and the React Flow task graph view.

### Acceptance criteria

- [ ] Founder can describe a goal in natural language
- [ ] AI proposes a bounty breakdown with dependencies, tracks, and budgets
- [ ] Founder can adjust the proposed plan before launching
- [ ] Launching creates and publishes all bounties from the plan
- [ ] Task graph visualizes bounties as nodes with dependency edges
- [ ] Nodes are color-coded by status and track (AI vs human)
- [ ] Graph supports zoom, filter, auto-layout, and click-to-expand

---

## Phase 8: Knowledge Base + Guided Mode

**User stories**: Searchable knowledge base, AI agent context, guided-mode wizards for non-technical founders

### What to build

The knowledge base is a persistent, searchable store of all workspace deliverables, documents, and context. It has a search-first UI with a large search bar, filters (type, tag, date, source bounty), and result cards. Items can be pinned and tagged. AI agents pull from the knowledge base for context when executing bounties (RAG-style retrieval). Guided mode provides interactive wizards and templates for non-technical founders: bounty creation wizard with AI suggestions, template library for common tasks, and AI-assisted task decomposition.

This phase adds the KnowledgeItem model, full-text search (PostgreSQL GIN index), and the guided-mode wizard components.

### Acceptance criteria

- [ ] Knowledge base UI with search bar, filters, and result cards
- [ ] Items are tagged, pinnable, and browsable by source bounty
- [ ] AI agents access knowledge base for context during execution
- [ ] Guided-mode bounty wizard walks non-technical founders through creation
- [ ] Template library offers pre-built bounty templates for common tasks
- [ ] Full-text search uses PostgreSQL GIN index on content and tags

---

## Phase 9: Custom Agent Builder + Multi-Agent Collaboration

**User stories**: Custom agent creation, agent chaining, parallel execution, marketplace publishing

### What to build

Power users can create custom agents by defining a system prompt, selecting a base model (GPT-4o, Claude), and configuring tool access. Custom agents can be kept private or submitted for marketplace review. Published agents are available to all users — the platform takes 20% of any premium agent fees. Multi-agent collaboration enables agent chaining: the output of one agent becomes the input for the next (e.g., research → copywriting → design). Agents can execute in parallel where dependencies allow. The founder approves at configurable checkpoints.

This phase extends the Agent model for custom creation, adds the agent builder UI, chaining/parallel execution in the execution engine, and marketplace publishing flow.

### Acceptance criteria

- [ ] User can create a custom agent with system prompt, model, and tool config
- [ ] Custom agents can be kept private or submitted for marketplace review
- [ ] Published custom agents appear in the marketplace for other users
- [ ] Agent chaining works: output of one agent feeds into the next
- [ ] Parallel agent execution runs independent bounties concurrently
- [ ] Founder can configure checkpoint approval rules
- [ ] Platform takes 20% cut on premium custom agent usage

---

## Phase 10: Real-Time Feeds + Team Collaboration + API

**User stories**: WebSocket activity feeds, team panel, multi-founder workspaces, external API, advanced analytics

### What to build

Real-time WebSocket events stream bounty status changes, agent activity, deliverable submissions, and workspace metrics to the dashboard. The team panel shows all active agents and freelancers with status indicators (active/idle/offline), current task, and performance metrics. Workspaces support multiple founders (team members with role-based permissions). An external REST API with API key auth gives power users programmatic access to bounties, agents, and workspace data. Advanced financial analytics add ROI per agent/freelancer, cost-per-deliverable, budget forecasting, and CSV/PDF export.

This phase completes the platform with real-time infrastructure, team collaboration, API access, and advanced analytics.

### Acceptance criteria

- [ ] WebSocket events stream bounty/agent/metrics updates in real-time
- [ ] Team panel shows agents and freelancers with status and current task
- [ ] Multiple founders can be invited to a workspace with role-based access
- [ ] External REST API with API key authentication is available
- [ ] Advanced financial analytics show ROI, cost-per-deliverable, forecasting
- [ ] Financial reports are exportable as CSV/PDF
- [ ] Rate limiting is enforced per plan tier on all API endpoints
