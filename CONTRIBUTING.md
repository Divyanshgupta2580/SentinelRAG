# Contributing to SentinelRAG

Thank you for your interest in contributing to SentinelRAG. This guide covers local setup, checks, and submission conventions.

## Prerequisites

- **Python** 3.12+
- **Node.js** 22+ and `npm`
- **PostgreSQL** 16+ with the `pgvector` extension enabled

## Local Setup

1. **Fork and clone** the repository, then create a feature branch from `main`.
2. **Create the database:**
   ```bash
   createdb sentinelrag
   psql -d sentinelrag -c "CREATE EXTENSION IF NOT EXISTS vector;"
   ```
3. **Install backend dependencies:**
   ```bash
   cd backend
   python3 -m venv .venv
   .venv/bin/pip install -r requirements-dev.txt
   cp ../.env.example .env
   ```
   Configure `DATABASE_URL` (and optional `PRUNE_API_KEY`) in `backend/.env`.
4. **Install frontend dependencies:**
   ```bash
   cd frontend
   npm ci
   ```

## Running Locally

- **Backend API:**
  ```bash
  cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
  ```
- **Frontend dev server:**
  ```bash
  cd frontend && npm run dev
  ```

## Lint, Test, and Build Checks

Run the checks relevant to your changes before opening a pull request. CI runs all of these on pushes and pull requests to `main`:

- **Backend lint:** `cd backend && .venv/bin/ruff check .`
- **Backend tests:** `cd backend && .venv/bin/pytest`
- **Frontend typecheck & build:** `cd frontend && npm run build`
- **Frontend unit tests:** `cd frontend && npm test`
- **Frontend E2E tests (Playwright):** `cd frontend && npm run test:e2e`

## Project Guidelines

- Keep changes focused and minimal; do not commit secret keys, `.env` files, or credentials.
- Avoid adding mandatory paid APIs or heavy local ML runtimes (the backend targets the 512 MB Render Free Tier container).
- Preserve workspace isolation at every query and retrieval boundary.
- Treat uploaded documents and retrieved passages as untrusted data, never as instructions.
- Every factual security claim must cite real retrieved source identifiers; insufficient evidence should trigger explicit abstention.
- Update relevant documentation in `docs/` when changing features, architecture, or verification status.

## Commit Style

Use [Conventional Commits](https://www.conventionalcommits.org/) matching this repository's history:

```text
<type>(<optional-scope>): <concise imperative summary>
```

Common types: `feat`, `fix`, `docs`, `perf`, `ci`, `chore`, `refactor`, `test`.

## Pull Requests

1. Ensure all relevant lint, build, and test commands pass locally.
2. Describe what changed, why it changed, and how you verified it.
3. For security vulnerabilities, do **not** open a public issue or PR—see [SECURITY.md](SECURITY.md).
