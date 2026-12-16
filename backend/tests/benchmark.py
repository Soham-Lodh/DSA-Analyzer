"""Offline pipeline timings. Run PYTHONPATH=. python tests/benchmark.py."""

import asyncio
import statistics
import time

from test_pipeline import BODY, Fake, analyze, budget, session


async def main():
    for lines in (0, 1000, 4500):
        request = BODY.model_copy(update={"code": BODY.code + "\nx += 1  # a" * lines})
        samples = []
        for _ in range(11):
            provider = Fake()
            c, s = session(provider)
            start = time.perf_counter()
            result = await analyze(c, s, request)
            samples.append((time.perf_counter() - start) * 1000)
        estimates = [
            budget(
                call["messages"], call["response_format"]["json_schema"]["schema"], s
            )
            + call["max_completion_tokens"]
            for call in provider.calls
        ]
        print(
            len(request.code),
            result.meta.chunks,
            result.meta.calls,
            sum(estimates),
            round(statistics.median(samples[1:]), 2),
            result.meta.stage_ms,
        )


if __name__ == "__main__":
    asyncio.run(main())
