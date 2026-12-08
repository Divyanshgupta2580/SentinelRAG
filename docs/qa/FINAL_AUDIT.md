# SentinelRAG — Independent Master Audit Report

**Audit Date:** 2026-12-09  
**Final Verdict:** `BLOCKED_EXTERNAL` (Neon PostgreSQL + `pgvector 0.8.7` live-verified; live PRUNE LLM blocked by `401 key_revoked`; remote neural embeddings/reranking unconfigured)

## 1. Live Provider & Database Verification
- **Neon PostgreSQL (`us-east-2`):** **VERIFIED LIVE** (`pgvector 0.8.7`, migrations applied, demo workspace & curated CVE/KEV data seeded).
- **PRUNE LLM API (`https://api.withprune.com/v1/chat/completions`, `gemini/gemini-3.5-flash-lite`):** **BLOCKED_EXTERNAL** — returned `401 authentication_error (key_revoked)` (`1300 ms`). Not retried after initial `401`.
- **Cloudflare Workers AI (Embeddings / Reranking):** Not configured (`local_dev` deterministic 384-d embeddings & lexical cross-score reranker active).

## 2. Test & Benchmark Evidence (Against Live Neon DB)
- **Backend Lint (`ruff check .`):** 0 errors
- **Backend Pytest (`pytest -v`):** **15/15 PASSED** (`160.30s` against live Neon)
- **Frontend Build (`tsc -b && vite build`):** 0 errors (`61.54 kB` gzipped JS)
- **Frontend Vitest (`vitest run`):** **1/1 PASSED**
- **Playwright E2E (`playwright test`):** **1/1 PASSED** (`2.9s` across all 11 screens against live Neon backend)
- **Neon 100-Q RAG Evaluation:**
  - Baseline: `Recall@5: 0.9857`, `Precision@5: 0.4971`, `MRR: 0.8040`, `nDCG@5: 0.8284`, `Abstention: 0.3333`, `Unsupported Claims: 0.2571`, `Cross-Workspace Isolation: 1.0000`, `avg_latency_ms: 1848.44`
  - Advanced: `Recall@5: 1.0000`, `Precision@5: 0.5543`, `MRR: 0.8826`, `nDCG@5: 0.8897`, `Abstention: 0.8333`, `Unsupported Claims: 0.1429`, `Cross-Workspace Isolation: 1.0000`, `avg_latency_ms: 3235.17`
- **CI Container Verification (Run `48139111898`):** `512 MiB` / `0.1 CPU`, `112.3 MiB` peak, startup `16,469 ms`, `OOMKilled=false`.
