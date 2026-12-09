import logging
import queue
import threading
import time
import uuid
from dataclasses import dataclass

from app.db.pool import get_conn

logger = logging.getLogger("sentinelrag.audit")


@dataclass(frozen=True)
class AuditEvent:
    workspace_id: str
    user_id: str | None
    action: str
    resource_type: str
    resource_id: str
    status: str
    details_json: str


class BoundedAuditLogger:
    """Single-worker bounded queue for durable, non-blocking audit persistence."""

    def __init__(self, maxsize: int = 256) -> None:
        self._queue: queue.Queue[AuditEvent | None] = queue.Queue(maxsize=maxsize)
        self._lock = threading.Lock()
        self._worker: threading.Thread | None = None
        self._enqueued = 0
        self._persisted = 0
        self._failed = 0
        self._sync_fallbacks = 0

    def _ensure_worker(self) -> None:
        with self._lock:
            if self._worker is None or not self._worker.is_alive():
                self._worker = threading.Thread(target=self._run, name="sentinelrag-audit-worker", daemon=True)
                self._worker.start()

    def _persist_event(self, ev: AuditEvent) -> None:
        last_exc: Exception | None = None
        for attempt in range(2):
            try:
                with get_conn() as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            INSERT INTO audit_logs (
                                id, workspace_id, user_id, action, resource_type, resource_id, status, details_json
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                            """,
                            (
                                str(uuid.uuid4()),
                                ev.workspace_id,
                                ev.user_id,
                                ev.action,
                                ev.resource_type,
                                ev.resource_id,
                                ev.status,
                                ev.details_json,
                            ),
                        )
                    conn.commit()
                with self._lock:
                    self._persisted += 1
                return
            except Exception as exc:
                last_exc = exc
                if attempt == 0:
                    time.sleep(0.05)
        with self._lock:
            self._failed += 1
        logger.error("Audit persistence failed after retry: action=%s err=%s", ev.action, type(last_exc).__name__)

    def _run(self) -> None:
        while True:
            item = self._queue.get()
            try:
                if item is None:
                    return
                self._persist_event(item)
            finally:
                self._queue.task_done()

    def enqueue(self, ev: AuditEvent) -> None:
        self._ensure_worker()
        try:
            self._queue.put_nowait(ev)
            with self._lock:
                self._enqueued += 1
        except queue.Full:
            with self._lock:
                self._sync_fallbacks += 1
            logger.warning("Audit queue full (maxsize=%d); persisting synchronously", self._queue.maxsize)
            self._persist_event(ev)

    def flush(self, timeout: float = 5.0) -> bool:
        """Drain pending audit events cleanly (used on shutdown and in tests)."""
        deadline = time.monotonic() + timeout
        while (not self._queue.empty() or self._queue.unfinished_tasks > 0) and time.monotonic() < deadline:
            time.sleep(0.02)
        return self._queue.empty() and self._queue.unfinished_tasks == 0

    def shutdown(self, timeout: float = 5.0) -> None:
        with self._lock:
            worker = self._worker
        if worker and worker.is_alive():
            try:
                self._queue.put(None, timeout=1.0)
            except queue.Full:
                pass
            worker.join(timeout=timeout)

    def stats(self) -> dict[str, int]:
        with self._lock:
            return {
                "enqueued": self._enqueued,
                "persisted": self._persisted,
                "failed": self._failed,
                "sync_fallbacks": self._sync_fallbacks,
                "pending": self._queue.qsize(),
            }


audit_logger = BoundedAuditLogger(maxsize=256)
