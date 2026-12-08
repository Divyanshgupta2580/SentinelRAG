"""Measure startup time, ingestion latency, concurrent RAG queries, DB connections, and RSS."""
import concurrent.futures
import time

import psutil
from fastapi.testclient import TestClient

from app.db.pool import get_conn, get_pool
from app.main import app


def main() -> None:
    proc = psutil.Process()
    t0 = time.perf_counter()
    with TestClient(app) as client:
        startup_ms = round((time.perf_counter() - t0) * 1000, 1)
        assert client.get("/ready").status_code == 200

        tok = client.post(
            "/api/v1/auth/login",
            json={"email": "analyst@apexcloud.demo", "password": "SentinelDemo!2026"},
        ).json()["access_token"]

        t_ing = time.perf_counter()
        up = client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {tok}"},
            data={"title": "Render Envelope Probe Doc", "doc_type": "policy"},
            files={"file": ("probe.md", b"# Probe\nZero trust MFA required for all endpoints (PROBE-99).", "text/markdown")},
        )
        ing_ms = round((time.perf_counter() - t_ing) * 1000, 1)
        doc_id = up.json()["document_id"]

        def one_query(i: int) -> tuple[int, int]:
            tq = time.perf_counter()
            r = client.post(
                "/api/v1/copilot/query",
                headers={"Authorization": f"Bearer {tok}"},
                json={"query": f"What is required for PROBE-99? ({i})", "mode": "advanced"},
            )
            return r.status_code, round((time.perf_counter() - tq) * 1000, 1)

        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
            results = list(ex.map(one_query, range(5)))

        client.delete(f"/api/v1/documents/{doc_id}", headers={"Authorization": f"Bearer {tok}"})

        pool = get_pool()
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT count(*) AS cnt FROM pg_stat_activity WHERE datname = 'sentinelrag'")
                db_conns = int(cur.fetchone()["cnt"])

        rss_mb = round(proc.memory_info().rss / (1024 * 1024), 2)
        print({
            "startup_ms": startup_ms,
            "ingestion_ms": ing_ms,
            "concurrent_5_queries": results,
            "pool_max_size": pool.max_size,
            "active_db_connections": db_conns,
            "peak_process_rss_mb": rss_mb,
        })


if __name__ == "__main__":
    main()
