# AGENTS.md — Python / FastAPI

Read root instructions and docs before changes. The P01 stack is installed and
locked; inspect project configuration and technical decisions before using APIs.

## Python conventions

- One installable `src/compatibility_lab` package, pyproject.toml and uv.lock.
  Pin Python in .python-version and requires-python; use uv, not global pip/venv
  edits or a second dependency manager. Verify commands from this directory.
- PEP 8 naming: snake_case modules/functions/variables, PascalCase classes,
  UPPER_CASE constants. Absolute package imports; no sys.path modification or
  wildcard imports. Group imports and format with Ruff.
- Annotate public functions and module boundaries. Use explicit return types,
  enums/Literal, dataclasses and typed collections. Prefer unknown external input
  validated through Pydantic over Any, casts or type-ignore without justification.
- Prefer functions for pure rules and classes for meaningful state/resources.
  Avoid Java-style getters, one-file-per-class rules and ceremonial inheritance.
- No mutable default arguments, naive timestamps, global request/session state,
  swallowed exceptions or catch-all success responses. Chain useful exceptions;
  convert known domain failures at the HTTP boundary without leaking internals.
- Use context managers for sessions/files/clients, pathlib for paths and explicit
  UTF-8. UTC aware instants for events; explicit timezone for human dates; stable
  rounding/serialization for reported numeric results.
- Docstrings explain public semantics and non-obvious constraints, not every line.
  Keep side effects out of imports and CPU-heavy analysis out of request handlers.

## API and layers

- Each implemented feature owns `router.py` (APIRouter/controller endpoints),
  `schemas.py` (HTTP DTOs), `service.py` (use cases) and `persistence.py` (database
  access), where those responsibilities exist. Add pure `rules.py` or `models.py`
  when needed. Do not create unused files merely to match a template.
- `main.py` only composes settings/resources, lifespan, middleware/error handlers
  and router registration. Feature routes do not live inside the app factory.
- Controller functions are idiomatic FastAPI; do not emulate Nest/Spring controller
  classes or decorators with custom wrappers. Use APIRouter tags/prefixes and
  Depends for request-scoped dependencies. Simple app-scoped services may be
  explicitly injected when constructing a router; no global service locator.

- Feature-first modules. Routers parse/validate/map; use cases authorize and
  orchestrate; repositories implement SQLAlchemy reads/writes. Domain rules are
  pure where possible. ORM entities are not public response schemas.
- FastAPI dependencies supply request-scoped principal/session/provider resources;
  no service locator or global mutable dependency container. Validate settings at
  startup, expose minimal health information, and close clients via lifespan.
- Sync DB driver/session means sync I/O handler, not blocking work in async def.
  If async is introduced, use compatible drivers/await throughout; do not share
  a Session/AsyncSession across concurrent tasks.
- Explicit Pydantic request/response models, deliberate coercion and forbidden
  unknown write fields. Validate max lengths, enums and upload bounds. OpenAPI
  schema and error codes are intentional contracts with generated web types.
- Authorization is mandatory for every object read/write, comparison input,
  proposal decision and export. A known UUID or hidden UI is not permission.

## Existing session boundary

- Reuse identity BrowserAuth parsing and IdentityService.authorize inside the
  use-case transaction for private features. Require the current X-Account-ID
  expectation and CSRF on writes; neither header grants authorization by itself.
  Keep the session/account checks and DB mutation atomic relative to logout.
- Raise DomainError for documented application failures. Unexpected SQL details
  and raw validation inputs must not appear in responses/logs. Declare the actual
  ErrorEnvelope status models in OpenAPI and regenerate web contracts.

## Persistence and reliability

- Alembic owns schema; never edit applied migrations, create_all at normal startup
  or default to resetting databases. Review autogeneration; verify upgrades on
  fresh and previous schemas and document destructive changes.
- Use cases own transaction boundaries; repositories do not commit independently.
  Constraints/indexes and revision checks protect races, not only preflight queries.
  Bounded pagination with stable ordering; avoid N+1 and loading all records.
- No model/network call in a long DB transaction. Capture authorized source revision,
  release transaction, call provider, then conditionally persist against revision.
- Timeouts, bounded retry/backoff and idempotency are explicit. Do not retry a
  non-idempotent mutation blindly. Durable jobs require persisted lifecycle and
  crash recovery, not only BackgroundTasks or an in-memory task list.
- Raw text is untrusted data; no eval/exec, arbitrary URL fetch or model-selected
  functions. Keys are server-only, redaction applies to logs and traces.

## Checks and tests

Configure Ruff lint/format, strict mypy for new application code and pytest in
pyproject.toml. Suggested commands AFTER configuration exists: uv sync --locked,
uv run ruff check ., uv run ruff format --check ., uv run mypy src,
uv run pytest. Do not report these as executed until actually run.

Unit tests target asymmetric matching, unknowns, weights, dealbreakers and source
rules. PostgreSQL integration covers migrations, authorization, revision conflicts,
duplicate confirmation/import and rollback. HTTPX tests cover real response/error
contracts; fake provider covers timeout/refusal/schema/evidence failures. No paid
network calls in required CI, no SQLite substitute for PostgreSQL behavior.


## Published comparison inputs

- core-rules-v1 is pinned to a questionnaire version/checksum. Change rule versions
  deliberately when semantics change; never silently apply old rules to a new edition.
- Demo candidates are published synthetic fixtures, separate from private accounts.
  Re-check owner access, candidate availability and source existence on result reads.
  Stored snapshots do not override source deletion/revocation. Source purge in P07
  must remove derived runs as well, not merely mark them stale.


## Private-data lifecycle (P07)

- Lock order is session/account, then the owned Profile, then child data. Private
  writes lock the profile and touch its data_revision in the same transaction.
  Profile replacement increments both profile and data revisions. Comparison
  idempotent replay and reads do not create a new private-data revision.
- Export/purge require profile ID plus expected data revision. Never silently
  refresh a destructive confirmation token after another tab writes data.
- sources revisions preserve raw text. Do not infer facts or assign trusted
  provenance from client input. AI stages must add cascade/source-revision checks
  to their derived tables and must release the DB transaction before model I/O.
- exports/dataset.py owns the portable JSONL record schema; regenerate/check
  contracts after changes. Redaction is an explicit projection with a second
  serializer guard, not a claim to anonymize arbitrary text.
- DomainError lives in exceptions.py; errors.py owns HTTP translation. Do not log
  stored Pydantic validation values. API validation errors must remain sanitized.
- create_app compiles the public route/OpenAPI schema before serving concurrent
  requests. Do not replace this with warning filters or framework monkeypatches.
