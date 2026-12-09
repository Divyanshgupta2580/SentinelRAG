# SentinelRAG — Performance & Resource Report

- **Target Envelope (Render Free Tier):** 512 MB RAM / 0.1 CPU, 1 Uvicorn worker, no persistent disk, peak < 400 MB.
- **GitHub Actions Container Verification (Run `48139111898`, `--memory=512m --cpus=0.1` against `pgvector/pgvector:pg16`):**
  - Container Cold Startup (`/ready` after migrations + seed): **`16,469 ms`**
  - Container Memory After Auth + Advanced RAG Query: **`112.3 MiB / 512 MiB` (`21.93%`)**
  - OOM Status: **`OOMKilled=false`**
- **Neon Remote DB Latency Optimisation (`us-east-2` TLS, `use_llm=False`):**
  - **Root Cause:** Sequential `get_conn()` round-trips (`dense_search` ~907ms + `bm25_search` ~752ms + synchronous `audit_insert` ~815ms).
  - **Optimisation:** Combined `dense` + `bm25` into a single `UNION ALL` SQL round-trip (`_hybrid_search`) and replaced per-request daemon threads with a single-worker `BoundedAuditLogger` (`maxsize=256`, synchronous fallback on overflow, `flush()` + `shutdown()` on app exit).
  - **Before -> After (5-run probe):**
    - Baseline RAG: `1,636.2 ms` (`p50: 1,586.2`, `p95: 1,844.6`) -> **`769.8 ms`** (`p50: 762.7`, `p95: 821.4`) (**-53%**)
    - Advanced RAG: `2,547.9 ms` (`p50: 2,522.9`, `p95: 2,882.8`) -> **`937.6 ms`** (`p50: 819.4`, `p95: 1,228.9`) (**-63%**)
  - **Full 100-Q Advanced Neon Benchmark:** `3,235.17 ms` -> **`1,341.54 ms`** (**-58.5%**) with `Recall@5: 1.0000` and `MRR: 0.8826`.
- **Audit Durability & Latency Trade-off:** `BoundedAuditLogger` decouples Neon audit `INSERT` latency (~815 ms) from query response time while bounding memory to 256 queued events and 1 worker thread, retrying failed DB writes once, logging errors explicitly, and draining on FastAPI `lifespan` shutdown.
