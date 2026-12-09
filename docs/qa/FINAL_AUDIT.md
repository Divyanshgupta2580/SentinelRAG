# SentinelRAG — Independent Master Audit Report

**Audit Date:** 2026-12-09  
**Final Verdict:** `LOCAL_GO_LIVE_PROVIDERS_VERIFIED` (Live Neon PostgreSQL + `pgvector 0.8.7` AND Live PRUNE `gemini-3.5-flash-lite` verified; Cloudflare Workers AI neural embeddings/reranking remain optional/unconfigured, using `local_dev` fallback)

## 1. Live Provider & Database Verification
- **Neon PostgreSQL (`us-east-2`, `pgvector 0.8.7`):** **VERIFIED LIVE** (migrations, seeding, 100-Q evals, and full Pytest/E2E passed).
- **PRUNE LLM API (`https://api.withprune.com/v1/chat/completions`, `gemini-3.5-flash-lite`):** **VERIFIED LIVE** (`PRUNE_LIVE_OK` at `1,668 ms`; live RAG Copilot query answered with `cache_hit: True`, `tokens_saved: 696`, `citations_valid: True`).
- **Cloudflare Workers AI:** Not configured (`local_dev` deterministic 384-d embeddings & lexical cross-score reranker active; remote contracts unit-tested).

## 2. Regression & Benchmark Evidence
- **Backend Lint (`ruff check .`):** 0 errors
- **Backend Pytest (`pytest -v`):** **16/16 PASSED** (4 provider tests + 7 RAG/module tests + 5 security/isolation tests)
- **Frontend Build (`tsc -b && vite build`):** 0 errors (`61.54 kB` gzipped JS)
- **Frontend Vitest (`vitest run`):** **1/1 PASSED**
- **Playwright E2E (`playwright test`):** **1/1 PASSED** (`2.7s` across all 11 screens against live Neon + live PRUNE)
- **Live PRUNE 10-Q Smoke Benchmark:**
  - Baseline: `faithfulness: 0.8571`, `abstention: 0.3333`, `citation_correctness: 1.0000`, `avg_latency_ms: 3907.0`, `total_tokens: 6944`
  - Advanced: `faithfulness: 0.5714`, `abstention: 1.0000`, `citation_correctness: 1.0000`, `avg_latency_ms: 2122.8`, `total_tokens: 3062` (**56% fewer tokens, 100% abstention**)
- **Optimized Neon 100-Q Advanced Benchmark:** `Recall@5: 1.0000`, `Precision@5: 0.5543`, `MRR: 0.8826`, `nDCG@5: 0.8897`, `Abstention: 0.8333`, `Cross-Workspace Isolation: 1.0000`, `avg_latency_ms: 1341.54`.
