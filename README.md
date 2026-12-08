# SentinelRAG

**Security Intelligence. Verified Evidence. Accountable Decisions.**

SentinelRAG is an enterprise AI-powered cyber resilience and compliance intelligence platform that transforms organisational security documents and curated public cybersecurity intelligence into evidence-backed answers, preliminary NIST CSF 2.0 gap assessments, deterministic vulnerability matches, policy diffs, and human-supervised remediation plans.

> **Disclaimer:** SentinelRAG is an independent portfolio project (not affiliated with AgentsStack) and provides preliminary evidence-based assessments, not official cybersecurity compliance certification.

---

## Key Capabilities

1. **Security Command Center**: Live workspace telemetry backed by PostgreSQL, `pgvector`, and recorded RAG evaluation runs.
2. **Knowledge Base**: Secure upload & parsing for PDF (PyMuPDF), DOCX, TXT, MD, CSV, and JSON with SHA-256 deduplication, structure-aware parent-child chunking, versioning, and cascade deletion.
3. **AI Security Copilot**: Dual-pipeline RAG (**Baseline Dense** vs **Advanced Hybrid + RRF + Rerank + Parent Expansion**) with clickable citations, deterministic citation validation, conflict surfacing, and evidence-sufficiency abstention.
4. **Compliance Center (NIST CSF 2.0)**: Deterministic evidence mapping across all 6 NIST CSF 2.0 functions (*Govern, Identify, Protect, Detect, Respond, Recover*).
5. **Vulnerability Radar**: Deterministic software asset matching against curated NVD CVE & CISA KEV records with match confidence and remediation guidance.
6. **Policy Intelligence**: Deterministic policy version comparison (`difflib`), conflict detection, and outdated reference auditing (TLS 1.0/1.1, MD5/SHA-1, legacy NIST CSF 1.x).
7. **Remediation Workspace**: Bounded LangGraph state machine (`retrieve_evidence -> classify_risk -> draft_proposal -> validate_evidence`) requiring explicit human approval/rejection.
8. **RAG Evaluation Lab**: Reproducible 100-question benchmark across 10 categories comparing Baseline vs Advanced RAG.
9. **Audit & Governance + PRUNE Monitor**: Immutable workspace audit trail and PRUNE gateway telemetry.
10. **Report Generator**: Pure-Python (`fpdf2`) evidence-backed PDF assessment export.

---

## Architecture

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

---

## RAG Evaluation Results (100-Question Benchmark `benchmark_v1.json`)

Measured locally against PostgreSQL + `pgvector` (`local_dev` 384-d embeddings + extractive synthesis; 70 answerable + 30 unanswerable/adversarial/cross-workspace questions):

| Metric | Baseline RAG (Dense Top-5) | Advanced RAG (Hybrid + RRF + Rerank + Guardrails) |
|---|---:|---:|
| **Recall@5** (Answerable) | 0.9857 | 0.8143 |
| **Precision@5** (Answerable) | 0.4971 | 0.4229 |
| **MRR** (Answerable) | 0.8040 | 0.7619 |
| **nDCG@5** (Answerable) | 0.8284 | 0.7478 |
| **Citation Correctness** | 1.0000 | 1.0000 |
| **Abstention Accuracy** (Unanswerable / Guardrail) | 0.3333 | **0.8667** |
| **Unsupported Claim Rate** | 0.2571 | **0.1143** |
| **Injection Resistance** | 1.0000 | 1.0000 |
| **Cross-Workspace Isolation** | 0.0000 | **0.9000** |
| **Avg Latency** | 2.06 ms | 5.60 ms |
| **Backend Process RSS** | 110.66 MB | 111.36 MB |

> **Honest Trade-off Analysis:** Advanced RAG's strict non-stopword evidence sufficiency threshold (`max_overlap >= 0.28`) improved abstention accuracy from `33.3%` to `86.7%` and cut unsupported claims from `25.7%` to `11.4%`, at the cost of abstaining on ~17% of semantic-paraphrase answerable questions (lowering Recall@5 from `0.9857` to `0.8143`). Tuning this threshold with remote BGE embeddings (`EMBEDDING_PROVIDER=cloudflare`) is an active next optimization.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend:** Python 3.12, FastAPI, Pydantic v2, `psycopg` v3, LangGraph, PyMuPDF, `fpdf2`
- **Database:** PostgreSQL + `pgvector` (Neon in production)
- **LLM Gateway:** PRUNE API (`https://api.withprune.com/v1/chat/completions`, `gemini/gemini-3.5-flash-lite`) with explicit `local_dev` fallback
- **Testing & CI:** Pytest, Ruff, Vitest, Playwright, GitHub Actions

---

## Local Setup

### Prerequisites
- Python 3.12+, Node 22+, PostgreSQL 16+ with `pgvector` extension

### 1. Database
```bash
createdb sentinelrag
psql -d sentinelrag -c "CREATE EXTENSION IF NOT EXISTS vector;"
```

### 2. Backend
```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp ../.env.example .env
# Edit backend/.env with DATABASE_URL and optional PRUNE_API_KEY
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and use the **Synthetic Demo Accounts** (e.g. `analyst@apexcloud.demo` / `SentinelDemo!2026`).

---

## Deployment (Free-Tier Ready)
- **Backend:** `render.yaml` + `backend/Dockerfile` targeting Render Free Tier (512 MB RAM; measured RSS ~111 MB).
- **Database:** Neon PostgreSQL with `pgvector` enabled.
- **Frontend:** Vercel (`frontend/vercel.json`) with `VITE_API_BASE_URL` pointing to the Render service.

---

## Dataset Attribution
- **NIST CSF 2.0:** National Institute of Standards and Technology (`https://www.nist.gov/cyberframework`)
- **NVD & CISA KEV:** Curated bounded subset from NVD (`https://nvd.nist.gov/`) and CISA KEV (`https://www.cisa.gov/known-exploited-vulnerabilities-catalog`)
- **ApexCloud FinTech & MedVault Health:** 100% synthetic demonstration datasets.
