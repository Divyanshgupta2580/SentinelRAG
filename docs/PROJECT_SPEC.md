# SentinelRAG — Project Specification (V1)

**Tagline:** Security Intelligence. Verified Evidence. Accountable Decisions.

## 1. Objective
SentinelRAG is an enterprise AI-powered cyber resilience and compliance intelligence platform that transforms organisational security documents and curated public cybersecurity intelligence (NIST CSF 2.0, NVD CVE, CISA KEV, OWASP, MITRE ATT&CK defensive references) into evidence-backed answers, preliminary compliance gap assessments, deterministic vulnerability matching, policy version comparisons, and human-supervised remediation plans.

> Disclaimer: SentinelRAG provides preliminary evidence-based assessments, not official cybersecurity compliance certification.

## 2. Target Users & Roles
- `administrator`: Workspace management, user roles, settings, full access.
- `security_analyst`: Document ingestion, Copilot queries, compliance assessments, vulnerability matching, policy diffs, remediation proposals, RAG evaluation.
- `reviewer`: Review/approve/reject remediation proposals, inspect audit logs and reports.
- `viewer`: Read-only access to dashboards, documents, assessments, and reports.

## 3. Architecture & Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS (light-mode-first, deep navy typography, slate surfaces, teal accents).
- **Backend:** Python 3.11+, FastAPI, Pydantic v2, psycopg3 / SQLAlchemy-free parameterized SQL or lightweight async/sync pool.
- **Database:** PostgreSQL + `pgvector` (Neon in hosted production; local PostgreSQL 17 + `pgvector 0.8.7` in dev).
- **Primary LLM:** PRUNE API (`https://api.withprune.com/v1/chat/completions`, `gemini/gemini-3.5-flash-lite`), with explicit `local_dev` fallback only when no key is present.
- **Embeddings & Reranking:** Configurable remote BGE-compatible provider (Cloudflare Workers AI / OpenAI-compatible) + deterministic `local_dev` fallback (384-dim hashed n-gram/TF-IDF vectors + lexical cross-score reranker) — zero PyTorch/Transformers in Render image.
- **Agent Orchestration:** LangGraph bounded state-machine for Remediation Workspace (`Finding -> Evidence Retrieval -> Risk Classification -> Remediation Proposal -> Evidence Validation -> Human Review -> Audit`).
- **Parsing:** PyMuPDF (`fitz`) for PDF, `python-docx` for DOCX, native parsers for TXT, MD, CSV, JSON.

## 4. API Contract Conventions
- Prefix: `/api/v1`
- Auth: JWT Bearer token (or httpOnly cookie) + workspace header/context (`workspace_id` enforced on every tenant query).
- Errors: `{ "error": { "code": "...", "message": "...", "details": ... } }` with standard HTTP status codes (400, 401, 403, 404, 409, 422, 429, 500).
- Health: `GET /health` (liveness) and `GET /ready` (DB + pgvector readiness).

## 5. Free-Tier Envelope (Render 512 MB / 0.1 CPU)
- Peak RSS target: < 400 MB.
- Connection pool: `max_size=5`.
- Upload limit: 5 MB per file; chunk batch size: 32; bounded concurrency.
- No Redis, Celery, PyTorch, Transformers, or Ollama in production image.
