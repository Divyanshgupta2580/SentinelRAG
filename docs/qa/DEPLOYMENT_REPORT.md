# SentinelRAG — Deployment Readiness Report

- **Backend Container:** `backend/Dockerfile` (Python 3.12-slim, Uvicorn single worker, `/health` & `/ready` endpoints).
- **Render Blueprint:** `render.yaml` configured for `plan: free` with `APP_SECRET_KEY` auto-generation and explicit `sync: false` for `DATABASE_URL`, `PRUNE_API_KEY`, `CORS_ORIGINS`.
- **Frontend Hosting:** `frontend/vercel.json` configured for SPA rewrites; production bundle built cleanly (`61.54 kB` gzipped JS).
- **CI/CD:** `.github/workflows/ci.yml` configured with `backend`, `frontend`, and `render-container-verify` (`512m` / `0.1 CPU`) jobs.

## Manual Deployment Steps (When External Credentials Are Ready)
1. **Neon PostgreSQL:** Create a Neon project, run `CREATE EXTENSION IF NOT EXISTS vector;`, and copy `DATABASE_URL`.
2. **PRUNE API Key:** Generate a new key in PRUNE Dashboard (replacing the revoked key) and set `PRUNE_API_KEY`.
3. **Render Backend:** Connect GitHub repo `Divyanshgupta2580/SentinelRAG` using `render.yaml`, set `DATABASE_URL`, `PRUNE_API_KEY`, and `CORS_ORIGINS` (your Vercel URL), then deploy and verify `/health` and `/ready`.
4. **Vercel Frontend:** Import `frontend/` root directory, set `VITE_API_BASE_URL` to your Render URL, and deploy.
