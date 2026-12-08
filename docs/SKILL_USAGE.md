# SentinelRAG — Installed Skill Usage Log

Verified accessible skills at `/Users/apple/.gemini/config/skills/` (44 skills).

| Phase | Skill Applied | Why Applied | Concrete Outcome |
|---|---|---|---|
| Phase 1-2 | `using-agent-skills` | Skill discovery and workflow discipline | Mapped phases to relevant skills; enforced scope & verification rules |
| Phase 1-2 | `spec-driven-development` | Structured spec before coding | Created `docs/PROJECT_SPEC.md`, `docs/FEATURE_REGISTER.md` |
| Phase 1-2 | `constraint-driven-development` | Define non-negotiable quality & resource bars | Created `CONSTRAINTS.md` with lint, test, security, and <400MB RSS targets |
| Phase 1-2 | `api-and-interface-design` | Contract-first REST API & error schema | Defined `/api/v1` contract and uniform `{error: {code, message}}` schema |
| Phase 1-2, 7 | `security-and-hardening` | Threat model, RBAC, isolation, injection guard | Implemented PBKDF2, JWT, `workspace_id` isolation, sanitization, regression tests |
| Phase 3-7 | `test-driven-development` | Automated verification & regression coverage | 10/10 Pytest tests + regression test for PRUNE telemetry bug |
| Phase 8 | `frontend-ui-engineering` | Accessible, responsive enterprise UI | Built 11-page light-mode UI, verified with Vitest & Playwright (desktop + mobile) |
| Phase 12 | `code-review-and-quality` | Independent final audit | Caught & fixed `%%RATE_LIMIT%%` SQL placeholder bug; produced `docs/qa/*` |
