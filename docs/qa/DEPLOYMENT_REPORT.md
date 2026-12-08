# SentinelRAG — Deployment Readiness Report

- **Backend Container:** `backend/Dockerfile` (Python 3.12-slim, Uvicorn single worker, `/health` & `/ready` endpoints).
- **Render Blueprint:** `render.yaml` configured for `plan: free` with `APP_SECRET_KEY` auto-generation and explicit `sync: false` for `DATABASE_URL`, `PRUNE_API_KEY`, `CORS_ORIGINS`.
- **Frontend Hosting:** `frontend/vercel.json` configured for SPA rewrites; production bundle built cleanly (`61.54 kB` gzipped JS).
- **CI/CD:** `.github/workflows/ci.yml` configured for backend (`ruff` + `pytest` with `pgvector/pgvector:pg16` service) and frontend (`npm ci && npm run build && npm test`).
- **Remaining Manual Steps:** Provision Neon DB + `pgvector`, create Render & Vercel projects, and set `PRUNE_API_KEY` + `DATABASE_URL` + `VITE_API_BASE_URL`.
