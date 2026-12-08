# Compatibility Lab

An explainable preference-comparison app built with Python, FastAPI, React, and PostgreSQL. A full-stack portfolio project exploring domain modeling, versioned data, API contracts, and privacy-aware application design.

> **Work in progress.** The core demo flows are implemented, but the project is not finished or production-ready. AI-assisted extraction, evaluation, data analysis, final accessibility QA, and public hosting are still planned. All demo profiles and content represent fictional adults.

## The idea

Compatibility Lab compares what one person explicitly wants with what another person explicitly answers. It evaluates both directions, explains individual findings, and keeps dealbreakers separate from softer preferences and missing information.

The goal is to make a comparison understandable and reproducible. It measures alignment of supplied answers; it does not predict relationship success or produce an overall “compatibility percentage.”

For example, if one profile wants a partner who enjoys hiking, a candidate's hiking answer can satisfy that preference. The reverse direction depends on the candidate's own expectations. An unanswered question stays unknown, and an explicit dealbreaker remains visible regardless of other matches.

## What works today

- **Demo authentication:** two isolated local accounts, server-side cookie sessions, logout and expiry, Argon2 password hashing, CSRF protection, and login rate limits.
- **Profile editing:** separate self-description and partner preferences, optional fields, explicit refusal to share, validation, and protection against stale updates.
- **Versioned questionnaire:** 18 questions across five areas, independent self and partner answers, importance weights, dealbreakers, partial saves, and read-only revision history.
- **Explainable comparisons:** three published synthetic candidates, results in both directions, findings by area, source links, and separate eligibility, alignment, and coverage.
- **Saved results:** versioned inputs and rules, immutable comparison records, stale-result indicators, and idempotent request handling.
- **Simulated sources:** comments and short survey responses with revision history, provenance, deduplication, and input limits. These sources currently provide context and do not affect scoring.
- **Data controls:** redacted JSONL downloads with a schema and checksum, explicit opt-in for fictional text, individual source deletion, questionnaire cleanup, and profile-data deletion.
- **Responsive web flows:** protected navigation, unsaved-change prompts, conflict recovery, and account-scoped query caching.

A local walkthrough takes you from **sign in → profile → questionnaire → candidate selection → comparison → evidence**, with **Sources** and **My data** available for exploring provenance, exports, and deletion.

## How comparisons work

| Result | Meaning |
| --- | --- |
| Eligibility | Whether explicit profile boundaries and dealbreakers permit the comparison: eligible, ineligible, or unknown. |
| Directional alignment | Weighted matches among the positive-weight choice criteria that can actually be evaluated. Calculated separately for A → B and B → A. |
| Data coverage | How much of each person's positive-weight criteria can be evaluated from the available answers. |
| Insufficient data | No evaluable positive-weight criteria; alignment is absent rather than reported as zero or perfect. |

Unanswered, skipped, no preference, withheld, and importance zero have distinct meanings. Free text is stored as context without automatic classification or numeric impact. Questionnaire definitions, scoring rules, and input revisions are versioned so a saved result can be traced to its inputs.

## Engineering approach

The backend is a modular monolith organized around features. HTTP routes handle transport, services own authorization and transactions, and repositories own database access. The comparison engine consists of typed domain functions independent of HTTP and persistence.

```text
React UI → TanStack Query → Feature API client → HTTP transport
                                                    ↓
                                              FastAPI routes
                                                    ↓
                                         Authorized use cases
                                           ↙              ↘
                                  Domain rules        Repositories
                                                           ↓
                                                       PostgreSQL
```

Some of the engineering problems covered by the implementation:

- **Concurrent edits:** revision checks reject stale writes with a conflict instead of silently overwriting another tab's changes.
- **Retry safety:** comparison request IDs prevent duplicate results when a response is lost after a successful write.
- **Authorization over time:** historical snapshots still require current access checks; deleting data or revoking a candidate removes access to dependent results.
- **Contract consistency:** FastAPI exports OpenAPI, TypeScript types are generated from it, and drift checks cover both API contracts and the JSONL dataset schema.
- **Browser state isolation:** private query keys include account context, and late responses cannot repopulate another account's cache.
- **Database integrity:** migrations, constraints, immutable-history triggers, and cascade deletion are tested against PostgreSQL.

### Stack

| Area | Tools |
| --- | --- |
| Backend | Python 3.13, FastAPI, Pydantic, SQLAlchemy, Alembic, psycopg |
| Database | PostgreSQL 17 |
| Frontend | React 19, TypeScript strict, Vite, MUI, React Router |
| State and forms | TanStack Query, React Hook Form, Zod |
| Quality checks | Ruff, mypy, pytest, ESLint, Vitest, Testing Library, Playwright |
| Tooling | uv, pnpm workspace, Docker Compose, GitHub Actions configuration |

Runtime versions and dependencies are pinned in the repository and lockfiles.

### Repository layout

```text
api/
  src/compatibility_lab/   Feature modules and pure comparison rules
  migrations/             Alembic migrations
  contracts/              Generated OpenAPI and dataset schema
  tests/                  Unit and PostgreSQL integration tests
web/
  src/                    React application and generated API types
  e2e/                    Playwright browser scenarios
analysis/                 Guidelines for the planned analysis phase
infra/                    Local development and test PostgreSQL services
scripts/                  Isolated browser-test runner
docs/                     Product scope, decisions, evidence, and manual QA
```

Start with the [comparison rules](./api/src/compatibility_lab/compatibility/rules.py), [technical decisions](./docs/TECH_DECISIONS.md), or [Python architecture review](./docs/PYTHON_REVIEW.md) for a closer look at the implementation.

## Run locally

Prerequisites: Docker with Compose, Node **24.19.0** from `.nvmrc`, pnpm **11.1.3**, and uv **0.13.13** on your `PATH`. Python **3.13.18** is selected by `api/.python-version` and managed through uv.

From the repository root:

```bash
nvm use
pnpm install --frozen-lockfile
uv --directory api sync --locked

# First setup only: copy this file if api/.env does not already exist.
cp -n api/.env.example api/.env

pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev:api
```

In a second terminal, from the same root:

```bash
nvm use
pnpm dev:web
```

- Web app: <http://127.0.0.1:5173>
- Interactive API documentation: <http://127.0.0.1:8000/api/docs>

The development database uses port **55432**; the separate disposable test database uses **55433**. The app uses ports **8000** and **5173**; an occupied port causes an error rather than a silent switch.

### Local demo accounts

| Account | Email | Password | Initial state |
| --- | --- | --- | --- |
| Maya | `maya@example.com` | `DemoOnly!2026` | Partially completed profile |
| Noah | `noah@example.com` | `DemoOnly!2026` | Empty profile |

These are public local fixture credentials. Login-screen buttons fill them in. Seeding adds missing demo data and preserves existing edits; it does not reset your workspace. Use fictional content only.

For an existing checkout, apply pending migrations with `pnpm db:migrate`. The current schema runs through `0005_sources_privacy`; upgrading does not require a database reset or another seed.

## Verification

```bash
# Lint, formatting, types, unit tests, and contract drift
pnpm check

# Python distributions and frontend production bundle
pnpm build

# PostgreSQL integration tests
pnpm db:test:up
TEST_DATABASE_URL=postgresql+psycopg://dating:dating-test-only@127.0.0.1:55433/dating_poc_test pnpm test:integration

# Browser tests; stop dev API/web processes first
pnpm --filter @dating-poc/web exec playwright install chromium
pnpm test:e2e
```

Integration tests use temporary schemas in the explicit test database. The browser runner creates its own schema, applies migrations and seed data, starts the app, and cleans up that schema afterward. It refuses databases not named `dating_poc_test`. Neither suite uses the developer's configured database.

The latest recorded local verification in the [implementation plan](./docs/IMPLEMENTATION_PLAN.md), dated **December 7, 2026**, reports:

| Suite | Recorded result |
| --- | --- |
| Python | 61 unit + 37 PostgreSQL/API tests passed; full suite also passed with warnings treated as errors |
| Web unit | 25 tests passed |
| Playwright | 48 tests passed across desktop and mobile viewports |
| Static checks and contracts | Lint, formatting, type checks, and generated-contract drift checks passed |
| Build | Python wheel/source distribution and web bundle passed |

These are recorded local results. The GitHub Actions workflow is configured, but a successful hosted run has not yet been recorded. Browser viewport tests do not replace real-device, keyboard-only, or screen-reader QA.

After changing public API schemas:

```bash
pnpm contracts:generate
pnpm contracts:check
```

Generated artifacts are `api/contracts/openapi.json`, `api/contracts/dataset.schema.json`, and `web/src/api/generated/schema.ts`. Do not edit them manually; generation does not require a live database.

## Roadmap and limitations

**Implemented:** P00–P07, covering the non-AI application flows.

**Still planned:**

- **P08:** fake-provider extraction, evidence validation, and explicit accept/edit/reject decisions for proposed observations.
- **P09:** a real provider adapter and evaluation against a synthetic reference dataset, including failure cases, cost, and latency.
- **P10:** reproducible Python analysis of source and extraction quality.
- **P11:** remaining portfolio assets, clean-install verification, accessibility review, and hosted CI evidence.
- **P12:** public read-only demo hosting; an interactive sandbox requires visitor isolation, quotas, and cleanup.

AI extraction is not implemented yet, and no external model is required for the current app. The planned AI flow proposes evidence-backed observations for user review; it must not silently change a profile or override explicit answers.

There is no public deployment, real-user signup, social scraping, chat, payments, or relationship-success prediction. The questionnaire and rules are demonstration logic, not a scientifically validated assessment. Supporting real people and personal data requires a separate privacy, consent, retention, and identity phase.

## Documentation

- [Product specification](./docs/PRODUCT_SPEC.md) — behavior, comparison semantics, scope, and planned AI flow.
- [Technical decisions](./docs/TECH_DECISIONS.md) — architecture, stack, security boundaries, and tradeoffs.
- [Implementation plan](./docs/IMPLEMENTATION_PLAN.md) — task status, verification evidence, and open decisions.
- [Demo and manual QA](./docs/DEMO_AND_QA.md) — local walkthroughs and acceptance scenarios.
- [Python review](./docs/PYTHON_REVIEW.md) — implementation review and the next-phase handoff.
- [Contributor instructions](./AGENTS.md) — repository conventions and delivery requirements.

The detailed project documents are currently written in Serbian; this README provides the English portfolio overview.
