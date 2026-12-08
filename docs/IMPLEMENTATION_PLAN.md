# SentinelRAG — Implementation Plan

## Phase 1 & 2: Foundation, Architecture, Constraints (Current)
- Establish directory structure, `.gitignore`, `.env.example`, `AGENTS.md`, `CONSTRAINTS.md`.
- Freeze scope in `docs/FEATURE_REGISTER.md`.
- Document architecture, data model, threat model in `docs/architecture/`.

## Phase 3: PRUNE Integration & Telemetry
- Inspect JEEVIKA PRUNE integration (read-only) -> verified `https://api.withprune.com/v1/chat/completions`, `gemini/gemini-3.5-flash-lite`, `X-Prune-Cache`, `X-Prune-Feature-Id`, `prune_metadata`.
- Transfer `PRUNE_API_KEY`, `PRUNE_BASE_URL`, `PRUNE_MODEL` into `backend/.env` (gitignored).
- Build `PRUNEClient` with timeouts, bounded retries, RPM rate limiting, error classification, token/cache telemetry, and `prune_telemetry` DB logging.

## Phase 4: Database, Auth & Document Ingestion
- PostgreSQL + `pgvector` schema & migrations (`workspaces`, `users`, `workspace_members`, `documents`, `document_versions`, `parent_chunks`, `child_chunks`, `audit_logs`, `prune_telemetry`, `nist_assessments`, `software_assets`, `vulnerabilities`, `policy_comparisons`, `remediation_proposals`, `eval_runs`).
- Auth (PBKDF2-SHA256 + HMAC-JWT) + RBAC + Workspace isolation.
- Ingestion pipeline: PDF/DOCX/TXT/MD/CSV/JSON -> normalization -> SHA-256 dedup -> structure-aware parent-child chunking -> batched embeddings -> pgvector + tsvector/BM25 indexing -> versioning & deletion cleanup.

## Phase 5: Baseline & Advanced RAG Engine
- Baseline RAG: Dense vector top-k -> context -> PRUNE -> answer.
- Advanced RAG: Query classification -> workspace/metadata filter -> Dense + BM25 -> RRF -> Cross-encoder rerank -> Parent expansion -> Token-aware deduped context -> Evidence sufficiency check & abstention -> PRUNE -> Deterministic citation validation -> Conflict surfacing -> Audit.

## Phase 6: Cybersecurity Intelligence Modules
- Curated public datasets (NIST CSF 2.0, NVD/CISA KEV subset, OWASP, MITRE ATT&CK defensive) + clearly labelled synthetic company docs & assets.
- Compliance Center (NIST CSF 2.0 6 functions, deterministic coverage).
- Vulnerability Radar (deterministic product/version matching + CISA KEV + confidence).
- Policy Intelligence (deterministic diff + conflict/outdated ref detection + PRUNE summary).
- Remediation Workspace (bounded LangGraph workflow + human approve/reject/revise + audit).
- PDF Report Generator (WeasyPrint/ReportLab/PyMuPDF-free pure-Python PDF via `fpdf2` or `reportlab`).

## Phase 7: Security, Governance & Reliability
- Prompt injection defense (untrusted data framing + pattern/instruction filtering + output validation).
- Rate limiting, CORS, security headers, sanitized logging, security regression tests.

## Phase 8: Professional React Frontend
- 11 pages with light-mode enterprise cybersecurity UI, responsive desktop/tablet/mobile, keyboard accessibility, real API integration, loading/empty/error states, guided demo.

## Phase 9: RAG Evaluation Lab
- >= 100 manually curated benchmark questions across 10 categories (tuning vs held-out split).
- Compare Baseline vs Advanced RAG (Recall@5/10, Precision@5, MRR, nDCG, Citation Correctness, Faithfulness, Abstention, Unsupported Claim Rate, Injection Resistance, Latency, Tokens).

## Phase 10, 11, 12: Deployment, Docs & Independent Audit
- Dockerfile (resource-constrained test), `render.yaml`, `vercel.json`, GitHub Actions workflows.
- `README.md` with Mermaid diagrams, `docs/INTERVIEW_GUIDE.md`.
- Independent Phase 12 QA audit, defect repair loop, `docs/qa/*` reports & `STATUS.json`.
