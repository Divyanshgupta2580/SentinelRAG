# SentinelRAG — Known Issues & Environment Notes

| ID | Category | Description | Impact | Mitigation / Status |
|---|---|---|---|---|
| KI-001 | Environment | `docker` CLI is not installed on the local macOS host. | Cannot run Docker locally. | Verified via GitHub Actions `render-container-verify` job (`512m` / `0.1 CPU`, `112.3 MiB`, `OOMKilled=false`). |
| KI-002 | Optional Credentials | Remote Cloudflare Workers AI keys (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`) are not configured. | Neural semantic embeddings and remote cross-encoder reranking are inactive. | `local_dev` deterministic 384-d embeddings + lexical cross-score reranker active; remote contracts unit-tested (`test_providers.py`). |
