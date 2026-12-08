# AGENTS.md — Dating POC / Compatibility Lab

## Read first

Read this file, `docs/PRODUCT_SPEC.md`, `docs/TECH_DECISIONS.md` and
`docs/IMPLEMENTATION_PLAN.md` before planning or implementing. Then read every
applicable nested AGENTS.md along the target path: `api/`, `web/`, `analysis/`.
Repository root: `/home/uros/Projects/dating-poc`. This is an independent
project; Trainingator and CMS remain reference projects, not dependencies.

The specification owns product behavior, technical decisions own selected stack
and boundaries, and the plan owns progress/evidence. The plan is not authority
to start unrelated tasks. Distinguish a recommendation from an accepted decision.

## Delivery and handoff

- Select a task ID, read dependencies and acceptance criteria, and implement a
  small complete vertical slice. Preserve unrelated work; inspect before editing.
- Update the plan with actual status, commands/results, limitations and next step.
  Required acceptance not verified means PARTIAL, not DONE.
- Give leftovers stable IDs, impact, owning task and closure criteria. Document
  durable decisions in docs; do not create a document for every helper.
- No commits, push, deployment or data resets unless requested. Local tests use
  isolated disposable databases, never the developer's configured database.
- Do not invent scripts, capabilities or successful checks. Add tooling deliberately,
  document it and verify before presenting commands as working.

## Core engineering rules

- Prefer explicit typed code and focused feature modules. Split by responsibility,
  not arbitrary file length. No generic BaseService/repository framework or
  interface per class. Avoid pass-through layers and speculative shared packages.
- Keep domain comparison rules independent of HTTP, database and LLM providers.
  Services own authorization/use cases/transactions; repositories own database I/O.
- Contracts are backend OpenAPI plus intentional examples and generated TS types.
  Change consumers, errors, fixtures and documentation together.
- English application copy, API errors and code identifiers. Preserve user content.
- Pin compatible stable runtime/dependencies and commit lockfiles. Add libraries
  for demonstrated needs; never add experimental features to suppress warnings.

## Product invariants

- Measure alignment of supplied answers, not relationship success. No undocumented
  overall percentage; similarity of embeddings is not compatibility.
- Self-description and desired partner attributes differ. Evaluate both directions;
  keep eligibility/dealbreakers separate from soft alignment and data coverage.
- Missing, null, no preference, zero, false and refusal to answer are intentional
  distinct states. Version questionnaires, scoring rules and input revisions.
- AI proposes supported observations; it never silently updates a profile or
  overrides an explicit answer. Persist provenance and user acceptance/rejection.
- Never infer sensitive identity, orientation, health, religious or political
  attributes from comments. Explicit optional input is not permission to send it
  to a model, publish it or reveal it to a comparison partner.
- MVP sources and demos are synthetic adults only. No real social scraping or
  third-party profiling. Real users/data require the future product/privacy phase.
- Source edits/deletion and revoked access invalidate derived access. Snapshots do
  not bypass deletion or authorization. Do not log full comments, private answers,
  credentials, cookies or provider keys.

## Completion

Run relevant configured lint/format/type/test/build checks. Use PostgreSQL for DB
constraints/migration integration, and fake AI for mandatory tests. State which
real-provider/manual/accessibility checks remain. Summarize delivered behavior,
contracts/migrations, evidence and next step; never call a scaffold production-ready.
