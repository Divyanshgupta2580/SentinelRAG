# SentinelRAG — System Architecture & Threat Model

## 1. End-to-End Flow

```mermaid
flowchart TD
    UI[React + TypeScript + Tailwind UI] --> API[FastAPI Backend /api/v1]
    API --> AUTH[JWT Auth + RBAC + Workspace Isolation]
    AUTH --> ORCH[Retrieval Orchestrator]
    ORCH --> VEC[(PostgreSQL + pgvector)]
    ORCH --> BM25[(PostgreSQL tsvector / BM25)]
    ORCH --> META[Workspace & Metadata Filter]
    VEC --> RRF[Reciprocal Rank Fusion]
    BM25 --> RRF
    META --> RRF
    RRF --> RERANK[Cross-Encoder Reranker]
    RERANK --> PARENT[Parent Context Expansion]
    PARENT --> GUARD[Prompt Injection Guard & Token Budget]
    GUARD --> PRUNE[PRUNE LLM API]
    PRUNE --> CITE[Deterministic Citation Validator]
    CITE --> OUT[Grounded Answer / Compliance / Policy Diff / Remediation]
    API --> AUDIT[(Audit Trail & PRUNE Telemetry)]
```

## 2. Data Model (PostgreSQL + pgvector)
- `workspaces`: `id`, `name`, `slug`, `settings_json`, `created_at`
- `users`: `id`, `email`, `password_hash`, `full_name`, `created_at`
- `workspace_members`: `workspace_id`, `user_id`, `role` (`administrator`, `security_analyst`, `reviewer`, `viewer`)
- `documents`: `id`, `workspace_id`, `title`, `doc_type`, `source_type`, `current_version`, `status`, `created_by`, `created_at`
- `document_versions`: `id`, `document_id`, `workspace_id`, `version_number`, `content_hash`, `file_name`, `mime_type`, `byte_size`, `raw_text`, `metadata_json`, `created_at`
- `parent_chunks`: `id`, `workspace_id`, `document_id`, `version_id`, `chunk_index`, `heading`, `page_number`, `section`, `content`, `token_count`
- `child_chunks`: `id`, `workspace_id`, `document_id`, `version_id`, `parent_id`, `chunk_index`, `content`, `embedding` (`vector(384)`), `search_tsv` (`tsvector`), `metadata_json`
- `nist_assessments`: `id`, `workspace_id`, `assessed_by`, `summary_json`, `findings_json`, `created_at`
- `software_assets`: `id`, `workspace_id`, `name`, `vendor`, `product`, `version`, `environment`, `criticality`, `created_at`
- `vulnerability_records`: `id`, `cve_id`, `vendor`, `product`, `affected_versions`, `cvss_score`, `severity`, `kev_listed`, `published_date`, `updated_date`, `remediation`, `source_url`, `provenance_json`
- `policy_comparisons`: `id`, `workspace_id`, `doc_a_id`, `doc_b_id`, `diff_json`, `summary_text`, `created_by`, `created_at`
- `remediation_proposals`: `id`, `workspace_id`, `title`, `finding`, `supporting_evidence_json`, `proposed_action`, `priority`, `rationale`, `responsible_role`, `dependencies_json`, `status`, `reviewer_notes`, `created_by`, `reviewed_by`, `created_at`, `reviewed_at`
- `eval_runs`: `id`, `workspace_id`, `pipeline_mode`, `model_id`, `dataset_version`, `sample_size`, `metrics_json`, `details_json`, `created_at`
- `prune_telemetry`: `id`, `workspace_id`, `feature_id`, `model`, `status`, `latency_ms`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `cache_hit`, `tokens_saved`, `error_code`, `request_id`, `created_at`
- `audit_logs`: `id`, `workspace_id`, `user_id`, `action`, `resource_type`, `resource_id`, `status`, `details_json`, `created_at`

## 3. Threat Model (STRIDE Summary)
- **Spoofing:** Mitigated by PBKDF2-SHA256 password hashing (200k+ iterations) and HMAC-SHA256 signed JWTs with expiration.
- **Tampering:** Parameterized SQL via `psycopg`, strict Pydantic v2 validation at API boundaries, SHA-256 content hashing for documents.
- **Repudiation:** Immutable `audit_logs` recording uploads, deletions, queries, assessments, remediation approvals/rejections, and auth failures.
- **Information Disclosure:** Strict `workspace_id` filtering on every SQL query and vector search; sanitized logs; no secrets in frontend or responses.
- **Denial of Service:** 5 MB upload cap, bounded chunking batches, per-IP/user RPM rate limiting, PRUNE RPM cap (20 RPM), bounded connection pool (`max_size=5`).
- **Elevation of Privilege:** RBAC checked on every endpoint; untrusted document content wrapped in XML-style data delimiters (`<untrusted_document_evidence>`) with system instructions forbidding tool/command execution from document text.
