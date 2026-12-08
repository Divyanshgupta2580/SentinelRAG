# SentinelRAG — Performance & Resource Report

- **Target Envelope (Render Free Tier):** 512 MB RAM / ~0.1 CPU, 1 Uvicorn worker, no persistent disk, peak < 400 MB.
- **Measured Local Envelope (`scripts/verify_render_envelope.py`):**
  - App Startup + Migrations + Seed: `81.4 ms`
  - Document Ingestion (`.md`): `17.2 ms`
  - 5 Concurrent Advanced RAG Queries: all `200 OK` (`1064 ms`–`4906 ms` under thread contention)
  - DB Connection Pool: `4` active connections (`max_size=5`)
  - Peak Process RSS: `152.11 MB` (during 100-Q eval: `79.86 MB`)
- **Container Verification:** `render-container-verify` job in `.github/workflows/ci.yml` builds `backend/Dockerfile` and runs it with `--memory=512m --cpus=0.1` against `pgvector/pgvector:pg16`, asserting `OOMKilled=false` and capturing `docker stats`.
- **Production Image Footprint:** Zero PyTorch, Transformers, Ollama, Redis, or Celery dependencies.
