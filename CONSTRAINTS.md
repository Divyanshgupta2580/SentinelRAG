# SentinelRAG Engineering Constraints

Last reviewed: 2026-12-08

## Floor (Blocking)
- **Type safety & lint:** Backend `ruff check .` passes with 0 errors; Frontend `tsc --noEmit` and `vite build` pass with 0 errors.
- **No suppression shortcuts:** No new `# type: ignore`, `@ts-ignore`, or `eslint-disable` without inline justification.
- **Test integrity:** No skipped or deleted tests to reach green.
- **Security:** Parameterized SQL only; PBKDF2/bcrypt password hashing; httpOnly/Bearer auth; workspace_id enforced on every tenant query; no secrets in repo or logs.
- **Resource budget (Render Free Tier):** Production Python image excludes PyTorch/Transformers/Ollama/Redis/Celery; peak RSS < 400 MB under realistic demo load.

## Quality Targets
- **Backend test coverage:** Core retrieval, ingestion, auth, tenant isolation, compliance, vulnerability matching, policy diff, and remediation workflows covered by Pytest.
- **Frontend verification:** Vitest unit tests + Playwright E2E + keyboard/a11y + responsive viewport checks (desktop, tablet, mobile).
- **RAG evaluation:** >= 100 benchmark questions across 10 categories; deterministic retrieval metrics (Recall@5, Recall@10, Precision@5, MRR, nDCG) + citation correctness + abstention + injection resistance recorded honestly without manipulation.
