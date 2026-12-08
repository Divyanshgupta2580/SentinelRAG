# SentinelRAG — Engineering Interview Guide

## 1. Why does this application need RAG?
Enterprise security policies, infrastructure audits, and CVE advisories change continuously and are tenant-private. Fine-tuning an LLM on every policy edit is expensive and leaks cross-tenant data; RAG grounds answers in workspace-scoped, versioned source passages with verifiable citations.

## 2. Why hybrid retrieval (Dense + BM25)?
Dense embeddings excel at semantic paraphrases ("How do we protect stored financial data?" -> "AES-256 KMS encryption"), while BM25/FTS excels at exact security identifiers (`CVE-2024-6387`, `PR.AA-01`, `ZT-TOK-900`). Combining both prevents silent misses on exact identifiers.

## 3. How does structure-aware chunking work?
`ingestion.py` parses headings, sections, and PDF page numbers, grouping text into ~1200-char **parent chunks** along heading boundaries, then splitting each parent into overlapping ~420-char **child chunks** for precision retrieval.

## 4. How does parent-child retrieval work?
Vector + BM25 search runs against small, focused **child chunks** for high signal-to-noise matching, then expands each hit to its deduplicated **parent chunk** so the LLM receives complete surrounding context.

## 5. How does Reciprocal Rank Fusion (RRF) work?
RRF merges ranked lists from Dense and BM25 retrieval using `score = sum(1 / (60 + rank_i))`, avoiding brittle score-normalization across cosine similarity and BM25 TF-IDF scales.

## 6. Why is reranking useful?
First-stage bi-encoder/BM25 retrieval optimizes recall over thousands of chunks. A cross-encoder reranker scores `(query, passage)` pairs jointly for the top-16 candidates, promoting passages with exact multi-term and identifier alignment.

## 7. How does citation verification work?
Every retrieved parent chunk is assigned `[C1]..[Cn]`. After generation, `_validate_citations()` deterministically parses all `[Ck]` markers and strips/flags any citation index not present in the authorised retrieved set.

## 8. How are prompt injection risks reduced?
1. Query-level regex guard blocks overt override/exfiltration prompts before retrieval.
2. Retrieved document passages are filtered for directive patterns (`[FILTERED_UNTRUSTED_DIRECTIVE]`) and wrapped in `<untrusted_document_evidence>` XML delimiters with system instructions treating them strictly as untrusted data.

## 9. How does workspace isolation work?
Every tenant table (`documents`, `parent_chunks`, `child_chunks`, `software_assets`, `remediation_proposals`, `audit_logs`) carries `workspace_id`. `get_auth_context()` validates `workspace_members` membership on every request, and every SQL/vector query filters by `WHERE workspace_id = %s`.

## 10. How is PRUNE integrated?
`PRUNEClient` calls `POST https://api.withprune.com/v1/chat/completions` (`gemini/gemini-3.5-flash-lite`, `X-Prune-Feature-Id`), enforces an RPM cap (`PRUNE_RPM_LIMIT=20`), bounded retries, timeouts, and logs latency/tokens/cache hits to `prune_telemetry`.

## 11. How does SentinelRAG operate within Render's 512 MB free tier?
No PyTorch, Transformers, Redis, or Celery in the production image. Embeddings/reranking use configurable remote APIs (Cloudflare Workers AI) or lightweight pure-Python `local_dev` hashing; PDF generation uses `fpdf2`; DB pool is capped at `max_size=5`. Measured RSS during 100-question evaluation: **111.36 MB**.

## 12. Key engineering trade-offs
- **Abstention threshold vs Recall@5:** Raising the evidence-overlap gate cut unsupported claims (`0.2571 -> 0.1143`) and raised abstention accuracy (`0.3333 -> 0.8667`), while lowering Recall@5 (`0.9857 -> 0.8143`) on paraphrased queries.
- **Deterministic matching for CVEs & NIST:** Vulnerability Radar and NIST CSF 2.0 use deterministic rules rather than LLM guesses to prevent hallucinated vulnerability claims.

## 13. Resume-Ready Project Bullets (Verified Facts Only)
- Built **SentinelRAG**, a multi-tenant cybersecurity & NIST CSF 2.0 compliance platform using **FastAPI, PostgreSQL/pgvector, LangGraph, and React/TypeScript**, operating at **111.36 MB RSS** within Render's 512 MB free-tier envelope.
- Engineered a **Hybrid RAG pipeline** (pgvector + PostgreSQL `tsvector` BM25 + Reciprocal Rank Fusion + parent-child chunking + deterministic citation validation), evaluated on a **100-question benchmark** improving abstention accuracy from **33.3% to 86.7%** and reducing unsupported claims from **25.7% to 11.4%**.
- Implemented **human-in-the-loop LangGraph remediation workflows**, **RBAC + workspace isolation**, and **prompt-injection sanitization** verified with automated Pytest security regression tests.
