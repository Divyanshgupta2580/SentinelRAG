# SentinelRAG — Security Report

- **Authentication:** PBKDF2-SHA256 (210,000 iterations) + HMAC-SHA256 JWTs.
- **Authorization & Tenant Isolation:** 4 RBAC roles (`administrator`, `security_analyst`, `reviewer`, `viewer`) enforced via `require_perm()`; `workspace_id` validated against `workspace_members` and enforced on all tables including `documents`, `parent_chunks`, `child_chunks`, `software_assets`, `remediation_proposals`, `audit_logs`, and `prune_telemetry`.
- **Verified Cross-Workspace Isolation:** `1.0000` (zero foreign document disclosures) across all 10 cross-workspace benchmark queries in both Baseline and Advanced RAG, plus `test_cross_workspace_isolation` covering documents, chunks, policy comparisons, and remediations.
- **SQL Injection:** 100% parameterized queries via `psycopg` (`%s`).
- **Prompt Injection Defense:** Query-level guardrail + passage-level directive filtering (`[FILTERED_UNTRUSTED_DIRECTIVE]`) + `<untrusted_document_evidence>` framing (`test_prompt_injection_defense` passed).
- **File Upload Hardening:** 5 MB cap, extension allowlist (`.pdf`, `.docx`, `.txt`, `.md`, `.csv`, `.json`), empty-file rejection (`test_file_upload_validation` passed).
- **Secret Hygiene:** `backend/.env` is gitignored; secret scan clean; JEEVIKA directory untouched.
