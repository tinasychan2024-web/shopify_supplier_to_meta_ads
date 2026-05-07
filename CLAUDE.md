# CLAUDE.md

## Project
Build a production-grade embedded Shopify SaaS app for dropshipping merchants.

The app must allow merchants to:
- search products across supported dropshipping suppliers
- review shipping, cost, margin, and media quality
- import products into Shopify with one click
- publish imported products to Facebook and Instagram
- create Meta ads from approved product assets
- keep inventory, pricing, and fulfillment mappings synchronized

This repository is intended for commercial-quality software, not a demo or throwaway prototype.

## Product Goal
Create a clean, trustworthy, easy-to-use app that merchants can realistically pay for.

The app should feel native inside Shopify Admin, use safe defaults, and expose enough operational visibility for a support or growth team to manage imports, publishing, and ad workflows.

## Current Scope
Initial target market:
- Shopify merchants
- dropshipping workflows
- US market first
- English content first
- 1–2 supplier connectors for MVP
- Facebook and Instagram support first
- Meta ads created in paused state by default

Out of scope for early phases:
- too many suppliers
- multi-language localization
- full-scale video generation pipeline
- highly experimental AI features
- complicated multi-region tax or compliance layers

## Working Style
Always work in phases.
Do not generate the entire codebase in one pass.
Do not make large architectural assumptions without reflecting them in the plan.

For every major task:
1. Read the relevant spec files first.
2. Summarize understanding.
3. Propose a scoped implementation plan.
4. Wait for confirmation when the task is large.
5. Then generate code in small, reviewable increments.

## Source Documents To Read First
Before making major architecture or code decisions, read:
- `docs/product-spec.md`
- `docs/architecture.md` if present
- `docs/adapters.md` if present
- this `CLAUDE.md`

If a referenced file does not yet exist, create only the minimum placeholder needed and note the gap clearly.

## Engineering Priorities
Prioritize in this order:
1. correctness
2. maintainability
3. merchant trust and operator visibility
4. safety around automation and ad spend
5. UX clarity
6. speed of implementation

## Architecture Principles
- Use a modular monorepo structure.
- Keep supplier connectors isolated behind interfaces.
- Keep Shopify logic isolated behind a dedicated service layer.
- Keep Meta publishing and Meta ads logic isolated behind dedicated adapters.
- Use explicit domain models and validation instead of untyped payload plumbing.
- Use background jobs for imports, publishing, inventory sync, and ads.
- Use idempotent workflows where external APIs are involved.
- Build for observability from the start.

## Recommended Tech Direction
Unless the repo already establishes a better choice, prefer:
- frontend: React + TypeScript + Shopify Polaris
- app shell: embedded Shopify app
- backend: Node.js + TypeScript
- API: Fastify or NestJS
- database: PostgreSQL + Prisma
- queue: RabbitMQ or BullMQ/Redis
- validation: Zod
- logging: Pino
- observability: OpenTelemetry + Sentry-ready structure

## UI Direction
The UI should be merchant-friendly, clean, and professional.
Use Shopify-native patterns where possible.
Avoid over-designed dashboards or flashy visuals.
Favor clarity, operational trust, and speed.

Primary screens should eventually include:
- Dashboard
- Supplier Search
- Product Review
- Import Center
- Publish Center
- Ads Center
- Settings

## Safety Defaults
- Imported products may default to draft unless explicitly configured otherwise.
- Ads must default to paused.
- High-risk operations need clear confirmation.
- Failed publish or ad jobs must never fail silently.
- Invalid tokens, missing media, and stock issues must be surfaced clearly.

## Code Quality Standards
- TypeScript strict mode.
- No `any` unless absolutely necessary and justified.
- Keep functions focused and named by domain intent.
- Use dependency injection or clearly structured service composition.
- Keep controllers/routes thin.
- Put domain rules in services or domain modules.
- Centralize config and environment validation.
- Write reusable types and schemas in shared packages.

## Data and Domain Standards
Define explicit models for:
- merchants
- shops
- supplier connections
- supplier products
- product mappings
- pricing rules
- publish jobs
- ad jobs
- audit logs
- OAuth tokens
- inventory snapshots

Do not collapse distinct concepts into a single generic JSON blob if they deserve first-class models.

## External API Rules
### Shopify
- Prefer modern API patterns and keep Shopify access behind a dedicated client/service layer.
- Verify webhook signatures correctly.
- Preserve idempotency for webhook-driven actions.

### Meta
- Keep Facebook publishing, Instagram publishing, and Meta ads flows separate.
- Respect media-processing workflows for Instagram publishing.
- Keep ad object creation auditable and reversible where possible.

### Suppliers
- Normalize all supplier data through adapter interfaces.
- Never leak raw supplier-specific assumptions into core domain logic.

## Queue and Job Rules
Use async jobs for:
- product import
- product update sync
- Facebook publish
- Instagram publish
- ad creation
- inventory sync
- tracking sync

Every job should support:
- status tracking
- retries
- failure reason capture
- audit log entry

## Testing Expectations
When generating code, include space for:
- unit tests for domain logic
- integration tests for service boundaries
- adapter tests for supplier connectors
- webhook verification tests

Do not try to fake completeness with placeholder tests that assert nothing useful.

## File and Repo Discipline
- Keep naming consistent.
- Prefer descriptive file names.
- Avoid giant files when domain boundaries are clear.
- Group code by domain responsibility, not random utility dumping.
- Add README notes where a module needs onboarding context.

## When Scaffolding
If asked to scaffold the repo:
- first propose folder structure
- then generate the monorepo skeleton
- then add package manifests and shared config
- then add domain packages
- then app packages
- then infrastructure and docs

## What To Avoid
- one giant app file
- tightly coupled supplier and Shopify code
- direct ad spend automation without pause/review controls
- silent background failures
- raw unvalidated request payloads flowing through the system
- fake production claims without actual structure to support them
- unnecessary visual complexity in merchant UI

## Output Expectations
When working on a major task, respond with:
1. a concise understanding summary
2. a scoped implementation plan
3. the files to create or modify
4. the code changes
5. any assumptions or open questions

If the task is too large, split it into phases and recommend the next best phase rather than over-generating.