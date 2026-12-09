import concurrent.futures
import threading
from unittest.mock import patch

from app.services.audit_queue import AuditEvent, BoundedAuditLogger


def _make_event(i: int) -> AuditEvent:
    return AuditEvent(
        workspace_id="11111111-1111-4111-8111-111111111111",
        user_id=None,
        action="rag_query",
        resource_type="copilot",
        resource_id="advanced",
        status="success",
        details_json=f'{{"seq": {i}}}',
    )


def test_bounded_audit_concurrent_and_single_worker():
    logger_inst = BoundedAuditLogger(maxsize=64)
    seen = []
    lock = threading.Lock()

    def fake_get_conn():
        raise RuntimeError("unused")

    with patch.object(logger_inst, "_persist_event", wraps=lambda ev: None) as mock_persist:
        def record(ev: AuditEvent):
            with lock:
                seen.append(ev.details_json)

        mock_persist.side_effect = record
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            list(ex.map(lambda i: logger_inst.enqueue(_make_event(i)), range(20)))
        assert logger_inst.flush(timeout=3.0)
        assert len(seen) == 20
        worker_threads = [t for t in threading.enumerate() if t.name == "sentinelrag-audit-worker"]
        assert len(worker_threads) <= 2
        logger_inst.shutdown(timeout=2.0)


def test_bounded_audit_queue_full_sync_fallback():
    logger_inst = BoundedAuditLogger(maxsize=1)
    persisted = []
    gate = threading.Event()

    def slow_persist(ev: AuditEvent):
        if len(persisted) == 0:
            gate.wait(timeout=0.3)
        persisted.append(ev)

    with patch.object(logger_inst, "_persist_event", side_effect=slow_persist):
        logger_inst.enqueue(_make_event(1))
        logger_inst.enqueue(_make_event(2))
        logger_inst.enqueue(_make_event(3))
        gate.set()
        assert logger_inst.flush(timeout=3.0)
        assert len(persisted) == 3
        assert logger_inst.stats()["sync_fallbacks"] >= 1
        logger_inst.shutdown(timeout=2.0)


def test_audit_db_failure_recorded_not_silent(caplog):
    logger_inst = BoundedAuditLogger(maxsize=8)
    with patch("app.services.audit_queue.get_conn", side_effect=RuntimeError("db down")):
        logger_inst.enqueue(_make_event(1))
        assert logger_inst.flush(timeout=3.0)
        st = logger_inst.stats()
        assert st["failed"] == 1
        assert "Audit persistence failed after retry" in caplog.text
        logger_inst.shutdown(timeout=2.0)
