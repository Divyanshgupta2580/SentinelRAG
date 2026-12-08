# SentinelRAG — Feature Register

Statuses: `PLANNED` | `IN_PROGRESS` | `IMPLEMENTED` | `VERIFIED` | `DEFERRED` | `BLOCKED` | `EXCLUDED`

## Included Core Modules

| ID | Feature | Priority | Status | Acceptance Criteria | Dependencies | Test Evidence | Reason |
|---|---|---|---|---|---|---|---|
| F-01 | Auth & Workspace Isolation | P0 | PLANNED | Sign-in, RBAC (4 roles), workspace scoping on all queries | PostgreSQL | Pending | Core multi-tenant security |
| F-02 | Command Center | P0 | PLANNED | Real DB metrics: docs, assessments, vulns, remediations, PRUNE telemetry | F-01, F-03..F-10 | Pending | Required executive overview |
| F-03 | Knowledge Base | P0 | PLANNED | Upload PDF/DOCX/TXT/MD/CSV/JSON, dedup, parent-child chunk, version, delete | F-01, pgvector | Pending | Core RAG ingestion |
| F-04 | AI Security Copilot | P0 | PLANNED | Baseline & Advanced RAG, clickable citations, abstention, conflict surfacing | F-03, F-11 | Pending | Core RAG Q&A |
| F-05 | Compliance Center | P0 | PLANNED | NIST CSF 2.0 6 functions, 5 evidence statuses, deterministic coverage | F-03 | Pending | Core compliance module |
| F-06 | Vulnerability Radar | P0 | PLANNED | Asset registry, deterministic product/version CVE & KEV matching | F-01 | Pending | Core cyber intel module |
| F-07 | Policy Intelligence | P1 | PLANNED | Policy version diff, added/removed/changed, conflicts, PRUNE summary | F-03, F-11 | Pending | Core policy governance |
| F-08 | Remediation Workspace | P0 | PLANNED | Bounded LangGraph workflow, human approve/reject/revise, audit | F-04, F-05, F-11 | Pending | Human-supervised remediation |
| F-09 | RAG Evaluation Lab | P0 | PLANNED | >=100 questions, Baseline vs Advanced metrics, real stored runs | F-04 | Pending | Critical portfolio differentiator |
| F-10 | Audit & Governance + PRUNE Monitor | P0 | PLANNED | Immutable audit trail, PRUNE usage/latency/cache/error telemetry | F-01, F-11 | Pending | Governance & quota protection |
| F-11 | PRUNE Provider Adapter | P0 | PLANNED | Live PRUNE API integration, retries, rate limit, sanitized logs | PRUNE credential | Pending | Mandatory primary LLM |
| F-12 | Report Generator | P1 | PLANNED | Evidence-backed PDF assessment report export | F-05, F-06, F-08 | Pending | Executive deliverable |
| F-13 | Settings | P1 | PLANNED | Workspace preferences, RAG mode defaults, provider status (no secrets) | F-01 | Pending | Required configuration UI |

## Explicitly Excluded Features

| Feature | Status | Reason for Exclusion |
|---|---|---|
| Offensive penetration testing | EXCLUDED | Out of scope; defensive intelligence only |
| Automated vulnerability exploitation | EXCLUDED | Safety & non-exploitation policy |
| Real-time network monitoring | EXCLUDED | Document & intel platform, not SIEM/IDS |
| Autonomous infrastructure changes | EXCLUDED | Human-in-the-loop approval required |
| Custom LLM training / fine-tuning | EXCLUDED | Free-tier constraint; RAG-first architecture |
| Blockchain / Web3 | EXCLUDED | Unnecessary complexity |
| Native mobile applications | EXCLUDED | Responsive web app only |
| Multiple compliance frameworks in V1 | EXCLUDED | V1 focuses deeply on NIST CSF 2.0 |
| Mandatory paid infrastructure | EXCLUDED | Portfolio free-tier architecture |
