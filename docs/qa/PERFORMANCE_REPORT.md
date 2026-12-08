# SentinelRAG — Performance & Resource Report

- **Target Envelope (Render Free Tier):** 512 MB RAM / 0.1 CPU, 1 Uvicorn worker, no persistent disk, peak < 400 MB.
- **GitHub Actions Container Verification (Run `48139111898`, `--memory=512m --cpus=0.1` against `pgvector/pgvector:pg16`):**
  - Container Cold Startup (`/ready` after migrations + seed): **`16,469 ms`**
  - Container Memory After Auth + Advanced RAG Query: **`112.3 MiB / 512 MiB` (`21.93%`)**
  - OOM Status: **`OOMKilled=false`**
- **Measured Local Envelope (`scripts/verify_render_envelope.py`):**
  - App Startup + Migrations + Seed: `81.4 ms`
  - Document Ingestion (`.md`): `17.2 ms`
  - 5 Concurrent Advanced RAG Queries: all `200 OK` (`1064 ms`–`4906 ms` under thread contention)
  - DB Connection Pool: `4` active connections (`max_size=5`)
  - Peak Process RSS: `152.11 MB`
- **Production Image Footprint:** Zero PyTorch, Transformers, Ollama, Redis, or Celery dependencies.
