"""Single event-loop job ownership. The browser holds a random bearer capability."""

import asyncio
import hashlib
import json
import logging
import os
import re
import time
import uuid
from pathlib import Path

from . import service
from .provider import AnalysisError, Run, Session, compact

VERSION = "pandora-2.0"


def identity(request):
    token = request.headers.get("X-Analysis-Key", "")
    if not re.fullmatch("[a-f0-9]{64}", token):
        raise AnalysisError(
            "invalid_job_key", "A random 32-byte job key is required.", 400
        )
    return hashlib.sha256(token.encode()).hexdigest()


class Job:
    def __init__(self, owner, key, fingerprint):
        self.owner = owner
        self.key = key
        self.fingerprint = fingerprint
        self.events = []
        self.changed = asyncio.Event()
        self.task = None
        self.expires = float("inf")
        self.run = Run(self.publish, self.save)
        self.path = owner.directory / f"{key}.json" if owner.directory else None
        self.retryable = False
        self.cursor = 0
        self.started = time.time()
        if self.path and self.path.exists():
            try:
                data = json.loads(self.path.read_text())
                if (
                    data["expires"] > time.time()
                    and data["version"] == VERSION
                    and data["fingerprint"] == fingerprint
                ):
                    self.run.checkpoints = data["parts"]
                    for name in (
                        "spent",
                        "cost",
                        "calls",
                        "tokens",
                        "retries",
                        "repaired",
                    ):
                        setattr(self.run, name, data[name])
                    self.cursor = data["cursor"]
                    self.started = data["started"]
            except (ValueError, KeyError, OSError):
                raise AnalysisError(
                    "checkpoint_error", "Checkpoint unreadable. Start a new job.", 503
                ) from None

    def save(self):
        if self.path:
            temp = self.path.with_suffix(".tmp")
            data = dict(
                version=VERSION,
                fingerprint=self.fingerprint,
                parts=self.run.checkpoints,
                spent=self.run.spent,
                cost=self.run.cost,
                calls=self.run.calls,
                retries=self.run.retries,
                tokens=self.run.tokens,
                repaired=self.run.repaired,
                expires=time.time() + self.owner.settings.job_retention_seconds,
                cursor=self.cursor + len(self.events),
                started=self.started,
            )
            with open(
                temp,
                "w",
                encoding="utf8",
                opener=lambda path, flags: os.open(path, flags, 0o600),
            ) as f:
                f.write(compact(data))
            temp.replace(self.path)

    def publish(self, event, data):
        self.events.append((event, data))
        self.changed.set()

    def start(self, body):
        self.retryable = False
        self.expires = float("inf")
        self.publish("stage", {"stage": "queued"})
        self.task = asyncio.create_task(self.work(body))

    async def work(self, body):
        s = self.owner.settings
        try:
            async with asyncio.timeout(
                s.analysis_max_runtime_seconds - (time.time() - self.started)
            ):
                result = await service.analyze(
                    Session(self.owner.gateway, self.run), s, body
                )
                await asyncio.sleep(0)
                self.publish("complete", result.model_dump())
        except asyncio.CancelledError:
            self.retryable = True
            raise
        except TimeoutError:
            self.publish(
                "error",
                dict(
                    code="deadline",
                    message="Analysis time limit reached. Submit fewer functions.",
                ),
            )
        except AnalysisError as e:
            self.retryable = e.code in {
                "waiting_rate_limit",
                "waiting_quota",
                "provider_unavailable",
                "timeout",
                "credits_exhausted",
            }
            self.publish(
                "error",
                dict(
                    code=e.code,
                    message=e.message,
                    retry_after=e.retry_after,
                    resumable=self.retryable,
                ),
            )
        except OSError:
            self.publish(
                "error",
                {
                    "code": "checkpoint_error",
                    "message": "Checkpoint unavailable. Check server storage.",
                },
            )
        except Exception as exc:
            logging.getLogger("pandora").error(
                "job=%s stage=%s error=%s",
                self.key[:12],
                self.run.stage,
                type(exc).__name__,
            )
            self.publish(
                "error",
                dict(
                    code="analysis_failed",
                    message="Analysis failed. Try a smaller example.",
                ),
            )
        finally:
            logging.getLogger("pandora").info(
                "job=%s state=%s calls=%d tokens=%d retries=%d",
                self.key[:12],
                self.events[-1][0],
                self.run.calls,
                self.run.tokens,
                self.run.retries,
            )
            self.expires = time.time() + s.job_retention_seconds
            if not self.retryable:
                self.erase()
            self.changed.set()

    def erase(self):
        self.run.checkpoints.clear()
        if self.path:
            self.path.unlink(missing_ok=True)

    async def cancel(self):
        if self.events and self.events[-1][0] == "cancelled":
            return
        if self.task and not self.task.done():
            self.task.cancel()
            await asyncio.gather(self.task, return_exceptions=True)
        self.erase()
        self.retryable = False
        self.cursor += len(self.events)
        self.events.clear()
        self.publish(
            "cancelled", {"code": "cancelled", "message": "Analysis cancelled."}
        )
        self.expires = time.time() + self.owner.settings.job_retention_seconds

    async def stream(self, after):
        while True:
            index = max(0, after - self.cursor)
            while index < len(self.events):
                kind, payload = self.events[index]
                index += 1
                after = self.cursor + index
                yield f"id: {self.cursor + index}\nevent: {kind}\ndata: {compact(payload)}\n\n"
                if kind in ("complete", "error", "cancelled"):
                    return
            if self.task.done():
                return
            self.changed.clear()
            try:
                await asyncio.wait_for(self.changed.wait(), 12)
            except TimeoutError:
                yield "event: heartbeat\ndata: {}\n\n"


class Jobs:
    def __init__(self, gateway, settings):
        self.gateway = gateway
        self.settings = settings
        self.active = {}
        self.directory = (
            Path(settings.checkpoint_dir) if settings.checkpoint_dir else None
        )
        if self.directory:
            self.directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.sweeper = asyncio.create_task(self.sweep())

    @property
    def running(self):
        return sum(not job.task.done() for job in self.active.values())

    async def sweep(self):
        while True:
            now = time.time()
            for key, account in list(self.gateway.daily_usage.items()):
                if account[0] <= time.monotonic():
                    self.gateway.daily_usage.pop(key)
            for key, j in list(self.active.items()):
                if j.expires <= now:
                    self.active.pop(key)
            if self.directory:
                for path in self.directory.glob("*"):
                    if (
                        re.fullmatch(r"[a-f0-9]{64}\.(json|tmp)", path.name)
                        and path.stem not in self.active
                    ):
                        if (
                            path.stat().st_mtime + self.settings.job_retention_seconds
                            < now
                        ):
                            path.unlink(missing_ok=True)
            await asyncio.sleep(min(30, self.settings.job_retention_seconds))

    async def close(self):
        tasks = [self.sweeper, *[j.task for j in self.active.values() if j.task]]
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)

    async def submit(self, request, body, enforce):
        key = (
            identity(request)
            if "x-analysis-key" in request.headers
            else uuid.uuid4().hex
        )
        fingerprint = hashlib.sha256(
            (self.settings.groq_model + body.model_dump_json()).encode()
        ).hexdigest()
        job = self.active.get(key)
        direct = getattr(
            getattr(getattr(request, "app", None), "state", None), "direct", 0
        )
        if (
            not job or (job.retryable and request.headers.get("x-resume") == "1")
        ) and self.running + direct >= self.settings.max_jobs:
            raise AnalysisError("queue_full", "Queue full. Retry later.", 503)
        if job:
            if fingerprint != job.fingerprint:
                raise AnalysisError(
                    "job_conflict", "Job input changed. Start a new analysis.", 409
                )
            if job.retryable and request.headers.get("x-resume") == "1":
                await enforce(request, body)
                job.cursor += len(job.events)
                job.events.clear()
                job.start(body)
            return job
        await enforce(request, body)
        if len(self.active) >= 8 * self.settings.max_jobs:
            raise AnalysisError(
                "queue_full", "Analysis queue is full. Try again later.", 503
            )
        job = Job(self, key, fingerprint)
        job.run.client_id = getattr(getattr(request, "state", None), "identity", "")
        self.active[key] = job
        job.start(body)
        return job
