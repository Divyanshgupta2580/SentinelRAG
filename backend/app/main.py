from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.db.pool import close_pool, get_conn, run_migrations
from app.routers import auth, documents_copilot, intelligence
from app.services.audit_queue import audit_logger
from app.services.demo_seed import seed_demo_environment


@asynccontextmanager
async def lifespan(_: FastAPI):
    run_migrations()
    seed_demo_environment()
    yield
    audit_logger.flush(timeout=5.0)
    audit_logger.shutdown(timeout=5.0)
    close_pool()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="SentinelRAG API",
        version="1.0.0",
        description="Security Intelligence. Verified Evidence. Accountable Decisions.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Workspace-Id"],
    )

    @app.middleware("http")
    async def security_headers_middleware(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_: Request, exc: HTTPException):
        detail = exc.detail
        if isinstance(detail, dict) and "code" in detail:
            body = {"error": detail}
        else:
            body = {"error": {"code": f"HTTP_{exc.status_code}", "message": str(detail)}}
        return JSONResponse(status_code=exc.status_code, content=body)

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok", "service": "sentinelrag-api"}

    @app.get("/ready")
    def ready() -> dict:
        try:
            with get_conn() as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
            return {"status": "ready", "database": "connected"}
        except Exception as exc:
            raise HTTPException(status_code=503, detail={"code": "DB_UNAVAILABLE", "message": "Database not ready"}) from exc

    app.include_router(auth.router)
    app.include_router(documents_copilot.router)
    app.include_router(intelligence.router)
    return app


app = create_app()
