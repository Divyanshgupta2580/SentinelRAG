import threading
import time
from collections import defaultdict, deque


class SlidingWindowLimiter:
    """Thread-safe in-memory sliding-window RPM limiter."""

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window_seconds: float = 60.0) -> bool:
        if limit <= 0:
            return False
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            q = self._buckets[key]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True


api_rate_limiter = SlidingWindowLimiter()
prune_rate_limiter = SlidingWindowLimiter()
