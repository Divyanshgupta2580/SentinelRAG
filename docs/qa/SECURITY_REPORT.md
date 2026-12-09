# SentinelRAG — Security Report

- **Authentication:** PBKDF2-SHA256 (210,000 iterations) + HMAC-SHA256 JWTs.
- **Authorization & Tenant Isolation:** 4 RBAC roles (`administrator`, `security_analyst`, `reviewer`, `viewer`) enforced via `require_perm()`; `workspace_id` validated against `workspace_members` and enforced on all tables (`documents`, `parent_chunks`, `child_chunks`, `software_assets`, `remediation_proposals`, `audit_logs`, `prune_telemetry`).
- **Verified Cross-Workspace Isolation & Abstention:** Both `baseline` (`union_overlap == 0.0` gate) and `advanced` (`union_overlap < 0.22 and max_dense < 0.30` gate) abstain cleanly on unanswerable cross-workspace queries in both live PRUNE and `local_dev` fallback modes (`test_cross_workspace_isolation` passed).
- **Bounded Audit Persistence:** `BoundedAuditLogger` (`maxsize=256`, single worker, retry-once + error logging + sync fallback on overflow + shutdown drain) verified by `test_audit_queue.py` (3/3 passed).
- **SQL Injection & Prompt Injection:** 100% parameterized `psycopg` queries; query-level + passage-level directive filtering (`[FILTERED_UNTRUSTED_DIRECTIVE]`) + `<untrusted_document_evidence>` framing (`test_prompt_injection_defense` passed).
- **Secret Hygiene:** `backend/.env` is gitignored; secret scan clean; JEEVIKA directory untouched.
