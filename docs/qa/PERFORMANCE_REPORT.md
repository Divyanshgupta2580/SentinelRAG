# SentinelRAG — Performance & Resource Report

- **Target Envelope (Render Free Tier):** 512 MB RAM / ~0.1 CPU, peak RSS < 400 MB.
- **Measured Backend RSS (`psutil` during 100-question RAG evaluation):**
  - Before Baseline Eval: `109.62 MB`
  - After Baseline Eval: `110.66 MB`
  - After Advanced Eval: `111.36 MB`
- **Average Query Latency (`local_dev` mode):**
  - Baseline RAG: `2.06 ms`
  - Advanced RAG: `5.60 ms`
- **Production Image Footprint:** Zero PyTorch, Transformers, Ollama, Redis, or Celery dependencies; DB pool capped at `max_size=5`.
