from functools import lru_cache
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def get_datasets_dir() -> Path:
    """Resolve datasets/ whether running from repo root (backend/app/...) or Docker (/app/app/...)."""
    here = Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / "datasets"
        if candidate.is_dir():
            return candidate
    return here.parents[2] / "datasets"


class Settings(BaseSettings):
    """Application settings loaded from environment and backend/.env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = Field(default="development")
    app_secret_key: str = Field(default="dev-insecure-change-me-in-production")
    cors_origins: str = Field(default="http://localhost:5173,http://127.0.0.1:5173")
    max_upload_bytes: int = Field(default=5 * 1024 * 1024)
    rate_limit_rpm: int = Field(default=60)

    database_url: str = Field(default="postgresql://apple@localhost:5432/sentinelrag")
    db_pool_min: int = Field(default=1)
    db_pool_max: int = Field(default=5)

    # PRUNE LLM Gateway
    prune_api_key: str = Field(default="")
    prune_base_url: str = Field(default="https://api.withprune.com/v1")
    prune_model: str = Field(default="gemini/gemini-3.5-flash-lite")
    prune_timeout_seconds: float = Field(default=8.0)
    prune_max_retries: int = Field(default=2)
    prune_rpm_limit: int = Field(default=20)

    # Embeddings & Reranker
    embedding_provider: str = Field(default="local_dev")
    embedding_model: str = Field(default="bge-small-en-v1.5")
    embedding_dim: int = Field(default=384)
    reranker_provider: str = Field(default="local_dev")
    reranker_model: str = Field(default="bge-reranker-base")

    cloudflare_account_id: str = Field(default="")
    cloudflare_api_token: str = Field(default="")
    embedding_api_base: str = Field(default="")
    embedding_api_key: str = Field(default="")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
