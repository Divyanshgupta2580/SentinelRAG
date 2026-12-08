# SentinelRAG — Known Issues & Environment Notes

| ID | Category | Description | Impact | Mitigation / Status |
|---|---|---|---|---|
| KI-001 | Environment | `docker` CLI is not installed on the local macOS host (`docker not found`). | Cannot execute `docker build` / `docker run --memory=512m` locally on this host. | Will still author & validate `Dockerfile` and `docker-compose.yml` syntax/structure and measure local Python backend RSS memory directly via `psutil`/`resource` under simulated load, and configure CI Docker build. |
| KI-002 | Credentials | Remote embedding/reranking keys (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`) are not present in local environment. | Hosted remote BGE embeddings cannot be called live locally. | Implemented explicitly labelled `local_dev` deterministic 384-dim embedding + lexical cross-encoder fallback; remote Cloudflare Workers AI path implemented and unit-tested with mocks. |
