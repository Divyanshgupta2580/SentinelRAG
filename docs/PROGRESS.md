# SentinelRAG — Progress Log

## Current Phase
- Live Provider Integration & Local Verification — **COMPLETED (`BLOCKED_EXTERNAL` for PRUNE)**

## Completed Tasks
1. **Neon PostgreSQL + pgvector Live Verification:** Configured `backend/.env` (gitignored), verified SSL connection to Neon `neondb`, confirmed `pgvector 0.8.7` extension, ran schema migrations, and seeded 2 workspaces, 5 users, 5 synthetic documents, and curated CVE/KEV records.
2. **PRUNE API Verification:** Tested `https://api.withprune.com/v1/chat/completions` (`gemini/gemini-3.5-flash-lite`) once; server responded `401 authentication_error (key_revoked)`. Stopped retrying immediately per policy; `local_dev` extractive fallback remains active.
3. **Full Test Suite Against Live Neon:** Ruff (`0` errors), Pytest (**15/15** passed), Frontend build (`0` errors), Vitest (**1/1** passed), Playwright E2E (**1/1** passed across all 11 screens).
4. **Live Neon 100-Question RAG Evaluation:** Preserved local benchmarks and recorded fresh Neon Baseline (`Recall@5: 0.9857`, `MRR: 0.8040`, `avg_latency_ms: 1848.44`) and Neon Advanced (`Recall@5: 1.0000`, `MRR: 0.8826`, `nDCG@5: 0.8897`, `avg_latency_ms: 3235.17`) runs in `eval_runs`.

## Remaining External Blockers
- Active, non-revoked `PRUNE_API_KEY` required for live LLM generation.
- Optional `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` for remote neural embeddings & cross-encoder reranking.
