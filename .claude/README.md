# `.claude/` — Skills + Setup

Repo-specific skills and setup guides for working in this codebase.

## Skills (`.claude/skill/`)

Reusable, scoped instructions Claude (or a human reading them) can pull up to perform a specific task following the patterns established by Phases 1–5.

| Skill | When to use |
|---|---|
| `add-supplier` | Scaffold a new supplier connector (enum, package, env, registry wiring) |
| `implement-supplier` | Fill in a stubbed connector with real HTTP client + mapper + tests |
| `db-migrate` | Safely change `schema.prisma` and generate migrations |
| `e2e-smoke` | Drive the full happy path via curl in under a minute |
| `phase-status` | Quick rundown of what's done vs stubbed across all 5 phases |
| `dev-mode-toggle` | Diagnose which adapters are dev-mode and how to flip individual ones to live |

## Setup (`.claude/setup/`)

Operational guides for running the app.

| Guide | What it covers |
|---|---|
| `local.md` | Full local dev setup, no external accounts required |
| `cloud.md` | Deployment topology + Render / Fly.io / AWS / GCP options |
| `production-checklist.md` | Gates that must be true before pointing real merchant traffic at the app |

## Convention

- Skills have YAML frontmatter (`name`, `description`) so they're invocable as Claude Code skills.
- Setup guides are plain markdown — read top-to-bottom.
- Both are versioned with the codebase. When you change a phase's behaviour, update the corresponding skill in the same PR.
