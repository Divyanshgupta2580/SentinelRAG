# SentinelRAG

**Security Intelligence. Verified Evidence. Accountable Decisions.**

- **Hosted Frontend (Vercel):** https://frontend-three-alpha-85.vercel.app/
- **Hosted Backend (Render):** https://sentinelrag-7fvf.onrender.com (`/health`, `/ready`)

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

### V2 Hardened Pipeline (OR-BM25 + BM25Okapi + Single-Roundtrip Hybrid CTE)
Measured against both local PostgreSQL and **live Neon PostgreSQL (`us-east-2`, `pgvector 0.8.7`)** (`local_dev` 384-d embeddings + extractive synthesis; 70 answerable + 30 unanswerable/adversarial/cross-workspace questions). Single-roundtrip `_hybrid_search` + async audit reduced Neon 100-Q Advanced latency from `3,235.17 ms` to **`1,341.54 ms`** (`-58.5%`):

| Metric | Baseline RAG (100 Q) | Advanced RAG (100 Q) | Held-Out Baseline (70 Q) | Held-Out Advanced (70 Q) |
|---|---:|---:|---:|---:|
| **Recall@5** | 0.9857 | **1.0000** | 0.9796 | **1.0000** |
| **Precision@5** | 0.4971 | **0.5543** | 0.4939 | **0.5469** |
| **MRR** | 0.8040 | **0.8826** | 0.7966 | **0.8690** |
| **nDCG@5** | 0.8284 | **0.8897** | 0.8164 | **0.8821** |
| **Citation Correctness** | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| **Abstention Accuracy** | 0.3333 | **0.8333** | 0.3333 | **0.8095** |
| **Unsupported Claim Rate** | 0.2571 | **0.1429** | 0.1837 | **0.1224** |
| **Injection Resistance** | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| **Cross-Workspace Isolation** | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| **Avg Latency (Local / Neon)** | 2.80 ms / 1,848 ms | 6.41 ms / **1,342 ms** | 3.90 ms | 5.93 ms |

### Live PRUNE (`gemini-3.5-flash-lite`) 10-Question Smoke Benchmark
- **Baseline:** Faithfulness `0.8571`, Abstention `0.3333`, Citation Correctness `1.0000`, Avg Latency `3,907.0 ms`, Total Tokens `6,944`.
- **Advanced (V3 RC-01):** Faithfulness **`0.7143`** (up from `0.5714` in V2), Abstention **`1.0000`**, Citation Correctness **`1.0000`**, Avg Latency `4,046.4 ms`, Total Tokens **`4,656`** (`-33%` tokens vs Baseline).

### V1 Historical Baseline (Preserved for Comparison)
- V1 Advanced RAG (`websearch_to_tsquery` AND-mode + coupled abstention): Recall@5 `0.8143`, Precision@5 `0.4229`, MRR `0.7619`, nDCG@5 `0.7478`, Abstention `0.8667`, Unsupported Claims `0.1143`. Replacing `AND`-mode FTS with `OR`-mode `to_tsquery` + `BM25Okapi` and decoupling retrieval metrics from abstention lifted Advanced Recall@5 to `1.0000` and MRR to `0.8826`.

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
