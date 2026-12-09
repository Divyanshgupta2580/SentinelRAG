# SentinelRAG — Hosted QA Report (Phase 1 Baseline & Audit)

**Hosted Frontend:** `https://frontend-three-alpha-85.vercel.app/`  
**Hosted Backend:** `https://sentinelrag-7fvf.onrender.com`  
**Audit Date:** 2026-12-09

## 1.1 Deployment & Connectivity Checks
| Check | Result | Measured Latency / Details |
|---|---|---|
| Vercel `GET /` | `200 OK` | `151 ms`, `214,141` B JS bundle (`/assets/index-Ua0BPGvi.js`) |
| `VITE_API_BASE_URL` in bundle | Verified | `https://sentinelrag-7fvf.onrender.com` |
| Render `GET /health` | `200 OK` | `301 ms`, `{"status":"ok","service":"sentinelrag-api"}` |
| Render `GET /ready` | `200 OK` | `498 ms`, `{"status":"ready","database":"connected"}` (Neon `pgvector`) |
| Render CORS preflight (`Origin: https://frontend-three-alpha-85.vercel.app`) | **PASS (`200`)** | `Access-Control-Allow-Origin: https://frontend-three-alpha-85.vercel.app` (verified after Render `CORS_ORIGINS` update) |
| Hosted Playwright E2E (All 11 Screens + Live PRUNE + Mobile `390×844`) | **PASS** | `consoleErrors: []`, `badResponses: []`, `mobileOverflow: false` |

## 1.2 Hosted Backend Functional & Live PRUNE Checks (Direct API)
- **Auth (`POST /api/v1/auth/login`):** `200 OK`
- **Live PRUNE Copilot (`POST /api/v1/copilot/query`):** `200 OK`, `provider_mode: "prune"`, `model: "gemini-3.5-flash-lite"`, `latency_ms: 9151`, `token_usage: {prompt_tokens: 776, completion_tokens: 26, total_tokens: 802}`
- **Settings (`GET /api/v1/settings`):** `200 OK`, no secrets exposed (`prune_configured: True`, `embedding_type: deterministic_local_hash`)
- **PDF Export (`GET /api/v1/reports/assessment.pdf`):** `200 OK`, `%PDF-1.3`

## 1.3 Hosted Security Review
- **RBAC:** `analyst@apexcloud.demo` -> `PATCH /api/v1/settings` returned `403 FORBIDDEN`.
- **Workspace Isolation:** `X-Workspace-Id: 22222222-2222-4222-8222-222222222222` returned `403 WORKSPACE_ACCESS_DENIED`.
- **Public Registration:** `POST /api/v1/auth/register` creates a brand-new isolated workspace (cannot join existing tenants).
- **Rate Limits:** `RATE_LIMIT_RPM=60` and `PRUNE_RPM_LIMIT=20` active.

## 1.4 Baseline Screenshots
Captured in `docs/ui/baseline/` (`auth-desktop.png`, `after-login-attempt.png`, `auth-mobile.png`).
- **Visual Problem:** Light-mode-only (`bg-slate-50` / `bg-white`), generic dashboard styling.
- **Hosted Blocker:** Render `CORS_ORIGINS` must include `https://frontend-three-alpha-85.vercel.app` for browser sign-in to succeed on Vercel.
