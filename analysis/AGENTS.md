# AGENTS.md — Python analysis and evaluation

Read root and API Python conventions plus plan/spec/technical decisions.
This area is introduced at P10, not a second web service at scaffold time.

## Reproducibility

- Use the project's locked Python environment and optional analysis dependency
  group. No notebook-local pip installs, sys.path hacks or hidden global state.
- Reusable transforms/metrics belong in importable modules; notebooks narrate
  results. Provide a CLI/command that rebuilds a report from a documented input.
  Verify notebooks from a clean kernel if they are part of delivery.
- Record dataset manifest/checksum/schema, seed, code revision, split definition,
  rule/prompt/model versions and settings. A seed alone does not guarantee a
  remote model returns identical outputs; preserve safe evaluation artifacts.
- Read redacted versioned exports, not arbitrary production DB credentials.
  Keep raw/processed/artifact responsibilities separate; generated files and real
  personal data are excluded from Git. Synthetic fixtures are clearly labeled.

## What is being evaluated

- Evaluate extraction separately from compatibility rules and relationship
  outcomes. Suggested metrics: per-topic precision/recall, unsupported-claim rate,
  evidence validity, abstention/coverage, corrections, latency and token/cost data.
  Report actual sample size and failure categories, not only one aggregate score.
- Keep a deterministic no-AI baseline. Golden labels are reviewed, not accepted
  solely because a model generated them. Synthetic examples test behavior; they
  do not validate predictions about real couples.
- Split by persona/source family, including paraphrases, BEFORE fitting or tuning.
  Keep held-out tests untouched during prompt/rule selection. Learned preprocessing
  is fit only on training data; use pipelines where appropriate to avoid leakage.
- No inference of sensitive attributes, psychological diagnosis or claims of a
  scientifically validated dating score. Do not derive sensitive subgroup labels
  for evaluation from comments. Any future study of real people needs its own plan.
- Treat prompts/comments/exports as untrusted input. No eval, executable pickles
  from unknown sources or external fetches triggered by dataset content.

## Delivery

Document how to regenerate tables/figures, bounds/limitations and a few meaningful
failure examples. Verify export schema and transformations with small fixtures.
Do not add training, RAG, embeddings or pgvector without a specific hypothesis,
baseline and measured benefit. No hardcoded secrets or paid provider calls in CI.
