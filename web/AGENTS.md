# AGENTS.md — React / TypeScript web

Read root instructions and product/technical/plan docs. This is a React/Vite web
application, not an Expo app or a copied dynamic CMS engine.

## Code and data

- TypeScript strict, feature-first modules, named components and focused hooks.
  Do not introduce any or duplicate backend DTOs manually; use generated OpenAPI
  types and targeted runtime validation at untrusted boundaries.
- UI → TanStack Query hooks → domain API class → shared transport. Components
  do not call fetch/axios directly. Backend is authoritative for ownership and
  comparison results; never duplicate scoring rules in the browser.
- Server data stays in Query. Local form state uses React Hook Form/Zod;
  presentation state stays local. Add a global store only for an actual need.
- Invalidate affected queries after mutations. Keep workspace/user IDs in cache
  keys; clear scoped private data on logout/account switch. Never persist private
  answers in localStorage as a convenience cache.
- Handle 401, forbidden, stale revision, loading, empty and provider unavailable
  states distinctly. Preserve dirty edits and expose safe retry/reload choices.

## Existing session boundary

- Reuse the session query and transport CSRF getter; do not create token storage
  or another auth provider cache. Private API calls carry their expected account
  ID so a stale tab cannot retarget a write after a cookie account switch.
- Private query keys begin with private/account ID. Use the shared session cache
  cleanup on identity changes, retain abort signals and guard late mutation
  success before writing private data back into the cache. Reuse
  setPrivateQueryData for mutation cache writes; it checks both the private key
  scope and the currently active account.
- Preserve the editor's baseline revision while dirty; background refetch must
  not replace a draft. Confirm discard/reload/signout and use real input refs for
  focus. AuthenticatedPage, WorkspaceHeader, useUnsavedChanges,
  UnsavedNavigationDialog and ChoiceGroup have real profile/questionnaire consumers;
  reuse them for the same behavior. Other controls stay feature-local; do not force the questionnaire into a generic form engine.

## Design and forms

- Use MUI theme tokens and shared primitives. One coherent light theme first;
  responsive layout, readable typography, restrained accents, clear primary CTA.
  No arbitrary inline color systems or one-off copies of common form controls.
- Every empty state must lead to the next authorized step. Expose profile,
  questionnaire, comments, compare and result flows through navigation.
- Visible labels, helper/error text, keyboard focus, semantic headings, accessible
  dialogs and adequate contrast. Statuses cannot rely only on color. Never render
  user text/AI output as unsanitized HTML.
- Show self values separately from partner expectations and importance. Missing
  data is not a negative verdict. Coverage, dealbreakers and directional alignment
  are distinct; avoid a decorative scientific-looking percentage.
- AI suggestions show source/evidence/uncertainty and explicit accept/edit/reject.
  Confirmation requires the current source revision. Never hide an extraction
  failure behind fake text or show fake provider output as live AI.
- Do not expose sensitive profile values in dashboard summaries, error telemetry,
  URLs or unauthorized comparison previews. Cookie sessions and CSRF follow the
  API design; no browser-stored bearer token shortcut.

## Checks

Use configured pnpm scripts only; pin runtime/package manager and lockfile.
Run lint, TypeScript, Vitest/Testing Library and build as appropriate. Playwright
must prove empty-profile setup, questionnaire save/resume, comparison evidence,
AI proposal decisions and cross-account isolation. Tests assert observable
behavior and wait for real UI transitions, not arbitrary sleeps or CSS internals.
Generated contract changes must be reviewed and checked for drift in CI.


## Adopted React client structure

Adapted from Configurable CMS React conventions; do not copy its record engine,
permissions model, npm scripts or application-specific assumptions.

```text
src/
  app/                     # router, providers, session boundary, theme
  api/
    client/                # Api.ts, ApiError.ts, normalizeApiError.ts
    generated/             # generated OpenAPI types; never hand-edit
    <domain>/              # DomainApi.ts, domain.queries.ts/mutations.ts
  features/<feature>/
    pages/                 # route composition
    components/            # forms, panels, focused UI
    model/                 # UI models, pure form/DTO conversions
    hooks/                 # only orchestration beyond domain Query hooks
  components/ui/           # small shared branded primitives
```

- Create folders only with their first consumer. Domains are profiles,
  questionnaires, sources, extraction and comparisons, not CMS records/schema.
- One configured Axios transport owns `/api/v1`, cookie credentials, CSRF header,
  timeout, cancellation and normalized field/conflict errors. Domain API classes
  use composition and remain independent of React and Query. Only the transport
  imports Axios. Forward Query AbortSignal for reads; do not report cancellation
  as a network error. No automatic mutation replay without idempotency.
- Hooks own query keys, invalidation and mutation state; domain API classes own
  endpoint calls. Do not add another Service/Repository chain in the frontend.
- JSON/FormData/download handling and normalized errors belong at the transport
  boundary. Generated types are not runtime validation; validate where needed.
- RHF is the single owner of editable form values. Controller/useController
  integrates MUI controls without double registration. Keep original revision
  and dialog state separate from field values. Preserve dirty drafts across
  refetches and conflicts; reset only for deliberate record/scope transitions.
- Share actual form behavior such as server-error focus and dirty dismissal;
  do not build an arbitrary JSON-driven form framework for these 18 questions.
- Session changes clear protected caches and CSRF state; ordinary writes only
  invalidate affected data. Do not copy Trainingator bearer storage or refresh
  endpoints into this cookie-session design.
- Keep a single ThemeProvider/CssBaseline; use readable named components and
  explicit branches, not large nested ternaries or configurable CRUD screens.


## Private snapshots and data deletion (P07)

- Immutable source/answer content is not a permanent access grant. Historical
  private queries use staleTime=0 and readonly screens wait for access rechecks;
  source/questionnaire deletion in another tab must not reappear through Back.
- Purge clears affected private history/results, while preserving the session.
  Download/post-request effects check the active account and component lifecycle.
- Destructive confirmation captures its original profile/data revision; a 409
  requires explicit reload/new confirmation, never an automatic token upgrade.
- Export blob errors go through the same sanitized transport/session boundary.
  Source text remains ordinary escaped content, never HTML or AI instructions.
