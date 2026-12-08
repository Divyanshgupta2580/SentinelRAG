from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from pgvector.psycopg import register_vector
import psycopg
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import get_settings

_pool: ConnectionPool | None = None


def _configure_conn(conn: Connection) -> None:
    try:
        register_vector(conn)
    except Exception:
        pass


def get_pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        settings = get_settings()
        _pool = ConnectionPool(
            conninfo=settings.database_url,
            min_size=settings.db_pool_min,
            max_size=settings.db_pool_max,
            configure=_configure_conn,
            kwargs={"row_factory": dict_row},
            open=True,
        )
    return _pool


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


@contextmanager
def get_conn() -> Iterator[Connection]:
    pool = get_pool()
    with pool.connection() as conn:
        yield conn


def run_migrations() -> None:
    settings = get_settings()
    migrations_dir = Path(__file__).parent / "migrations"
    sql_files = sorted(migrations_dir.glob("*.sql"))
    with psycopg.connect(settings.database_url, autocommit=False) as conn:
        with conn.cursor() as cur:
            for sql_file in sql_files:
                cur.execute(sql_file.read_text(encoding="utf-8"))
        conn.commit()
    close_pool()
