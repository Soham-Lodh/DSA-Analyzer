"""In-memory rate limiting. This is per process: with several workers or replicas
each process keeps its own window. The README states this limitation."""

import time
from collections import defaultdict, deque

from .config import Settings


class RateLimiter:
    def __init__(self, settings: Settings) -> None:
        self.per_minute = settings.limit_per_minute
        self.per_day = settings.limit_per_day
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, client_id: str) -> int | None:
        """Return None when allowed, otherwise the seconds to wait."""
        now = time.time()
        hits = self._hits[client_id]
        while hits and hits[0] < now - 86400:
            hits.popleft()

        minute = [t for t in hits if t > now - 60]
        if len(minute) >= self.per_minute:
            return max(1, int(60 - (now - minute[0])) + 1)
        if len(hits) >= self.per_day:
            return max(1, int(86400 - (now - hits[0])) + 1)
        hits.append(now)
        return None
