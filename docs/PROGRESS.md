# SentinelRAG — Progress Log

## Current Phase
- Hardening, RAG Optimisation & Release Goal — **COMPLETED**

## Completed Tasks
1. **Phase 1 Security Audit:** Verified 0 actual cross-workspace leaks; fixed `prune_telemetry` `OR workspace_id IS NULL` scoping in `intelligence.py`; added `p.workspace_id = %s AND d.workspace_id = %s` defense-in-depth in `rag_engine.py`; expanded `test_cross_workspace_isolation` across documents, chunks, policy diff, remediations, and both RAG modes.
2. **Phase 2 RAG Quality Optimisation:** Replaced `AND`-joined `websearch_to_tsquery` with `OR`-joined `to_tsquery` + `rank_bm25.BM25Okapi`; decoupled retrieval metrics (`retrieved_docs_debug`) from abstention in `evaluator.py`; refined sufficiency gate (`max_overlap < 0.25 and max_dense < 0.34`). Advanced Recall@5 improved `0.8143 -> 1.0000`, MRR `0.7619 -> 0.8826`, nDCG@5 `0.7478 -> 0.8897`, Cross-Workspace Isolation `1.0000`.
3. **Phase 3 Provider Integration:** Added explicit capability labels (`deterministic_local_hash`, `neural_semantic_remote`, `lexical_cross_score`, `cross_encoder_remote`, `extractive_local_fallback`, `live_prune_llm`) and 3 provider contract tests (`test_providers.py`).
4. **Phase 4 Comprehensive QA:** Expanded Pytest to **15/15 passing** and Playwright E2E across all 11 screens; fixed `App.tsx` logout tab-reset bug caught during E2E.
5. **Phase 5 Render Free-Tier Verification:** Added `render-container-verify` job (`512m` / `0.1 CPU`) to `.github/workflows/ci.yml` and ran `scripts/verify_render_envelope.py` (`startup_ms: 81.4`, `ingestion_ms: 17.2`, 5/5 concurrent queries 200 OK, `peak_process_rss_mb: 152.11`).
6. **Phase 6-7 Docs & Release Audit:** Updated all QA reports, `FEATURE_REGISTER.md`, `README.md`, and `STATUS.json`.

## Remaining External Blockers
- Fresh `PRUNE_API_KEY` (existing JEEVIKA key returned `401 key_revoked`).
- Cloud hosting credentials (Neon, Render, Vercel) for live public deployment.
