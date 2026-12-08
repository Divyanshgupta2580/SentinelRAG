# SentinelRAG — Architectural Decision Records (ADRs)

## ADR-001: PRUNE API Contract Reuse
- **Context:** Phase 3 requires integrating PRUNE from JEEVIKA without modifying JEEVIKA.
- **Decision:** Use OpenAI-compatible `POST https://api.withprune.com/v1/chat/completions` with `Authorization: Bearer <PRUNE_API_KEY>`, default model `gemini/gemini-3.5-flash-lite`, `X-Prune-Cache` and `X-Prune-Feature-Id` headers, and parse `usage` + `prune_metadata`.
- **Consequences:** Matches verified JEEVIKA contract; protects shared quota via SentinelRAG-side RPM limiting (20 RPM default) and bounded retries.

## ADR-002: Lightweight Embedding & Reranking Strategy for Render 512 MB Envelope
- **Context:** Render Free Tier provides 512 MB RAM / ~0.1 CPU. PyTorch/Transformers exceed this envelope.
- **Decision:** Support remote BGE-compatible embeddings and reranking (Cloudflare Workers AI / OpenAI-compatible) via `EMBEDDING_PROVIDER` and `RERANKER_PROVIDER`, plus an explicitly labelled `local_dev` deterministic 384-dim hashed n-gram + TF-IDF embedding and lexical cross-score reranker when remote embedding keys are not configured.
- **Consequences:** Zero heavy ML dependencies in production image; deterministic, fast local/CI testing; remote BGE pluggable via env vars.

## ADR-003: Pure-Python PDF Generation (`fpdf2`)
- **Context:** Need evidence-backed PDF report export without heavy headless browser or C-library dependencies (like WeasyPrint/GTK).
- **Decision:** Use `fpdf2` for structured, lightweight PDF report generation.
- **Consequences:** Tiny memory footprint (< 5 MB), pure Python, reliable on Render Free Tier.

## ADR-004: Parameterized SQL with `psycopg` (v3)
- **Context:** Need full control over `pgvector` cosine distance (`<=>`), `tsvector` BM25/FTS ranking, and tenant `workspace_id` isolation without ORM overhead.
- **Decision:** Use `psycopg[binary]` + `psycopg_pool` with strict parameterized queries (`%s`) and `pgvector` vector registration.
- **Consequences:** Low memory footprint, fast queries, zero SQL injection surface.
