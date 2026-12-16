"""One process, one model and one shared quota pool, regardless of key count."""

import asyncio
import hashlib
import json
import math
import random
import re
import time
from collections import deque
from dataclasses import dataclass, field
from email.utils import parsedate_to_datetime

from groq import APIConnectionError, APIStatusError, APITimeoutError, AsyncGroq

from .config import Settings


class AnalysisError(Exception):
    def __init__(self, code, message, status=502, retry_after=None):
        super().__init__(message)
        self.code, self.message, self.status, self.retry_after = (
            code,
            message,
            status,
            retry_after,
        )


@dataclass
class Run:
    emit: object = lambda *_: None
    save: object = lambda: None
    checkpoints: dict = field(default_factory=dict)
    client_id: str = ""
    cost: float = 0.0
    calls: int = 0
    spent: int = 0
    tokens: int = 0
    retries: int = 0
    repaired: bool = False
    timings: dict = field(default_factory=dict)
    stage: str = "queued"
    since: float = field(default_factory=time.monotonic)

    def progress(self, stage, **detail):
        now = time.monotonic()
        self.timings[self.stage] = self.timings.get(self.stage, 0) + int(
            (now - self.since) * 1000
        )
        self.stage, self.since = stage, now
        self.emit("stage", {"stage": stage, **detail})


@dataclass(frozen=True)
class Model:
    context: int
    output: int
    strict: bool
    reasoning: bool


MODELS = {
    f"openai/gpt-oss-{size}b": Model(131072, 65536, True, True) for size in (20, 120)
}


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def estimate(text):
    return math.ceil(len(text.encode()) / 3.5)


def budget(messages, schema, settings):
    return 64 + math.ceil(
        settings.token_safety_factor * estimate(compact(messages) + compact(schema))
    )


def ceiling(s):
    return min(
        s.request_tokens,
        s.provider_tpm,
        MODELS.get(s.groq_model, Model(8192, 2048, False, False)).context,
    )


def duration(value):
    if not value:
        return 0
    try:
        if re.fullmatch(r"(?:[0-9.]+(?:ms|[smhd]))+", value):
            return sum(
                float(n) * {"ms": 0.001, "s": 1, "m": 60, "h": 3600, "d": 86400}[unit]
                for n, unit in re.findall(r"([0-9.]+)(ms|[smhd])", value)
            )
        if re.fullmatch("[0-9.]+", value):
            return float(value)
        return max(0, parsedate_to_datetime(value).timestamp() - time.time())
    except (TypeError, ValueError, OverflowError):
        return 0


@dataclass(frozen=True)
class FailureDetails:
    status: int
    provider_code: str
    provider_type: str
    request_id: str
    remaining_tokens: str
    remaining_requests: str
    reset_tokens: float
    reset_requests: float


def classify(exc):
    error = _classify(exc)
    if isinstance(exc, APIStatusError):
        headers = exc.response.headers
        body = exc.body if isinstance(exc.body, dict) else {}
        if isinstance(body.get("error"), dict):
            body = body["error"]

        def label(key):
            value = str(body.get(key, ""))
            return value if re.fullmatch(r"[a-z_]{1,64}", value) else ""

        error.details = FailureDetails(
            exc.status_code,
            label("code"),
            label("type"),
            headers.get("x-request-id", "")[:100],
            headers.get("x-ratelimit-remaining-tokens", "")[:20],
            headers.get("x-ratelimit-remaining-requests", "")[:20],
            duration(headers.get("x-ratelimit-reset-tokens")),
            duration(headers.get("x-ratelimit-reset-requests")),
        )
    return error


def _classify(exc):
    if isinstance(exc, APITimeoutError):
        return AnalysisError("timeout", "Provider timed out.", 504)
    if isinstance(exc, APIConnectionError):
        return AnalysisError("provider_unavailable", "Provider connection failed.", 503)
    status = exc.status_code
    headers = exc.response.headers
    body = str(exc.body).lower()
    delay = duration(headers.get("retry-after"))
    if "content_filter" in body or "refusal" in body:
        return AnalysisError("refused", "The provider declined this analysis.")
    if status == 402 or "insufficient_quota" in body or "insufficient credit" in body:
        return AnalysisError(
            "credits_exhausted", "Provider spending limit reached.", 503
        )
    if status in (401, 403):
        return AnalysisError(
            "invalid_key" if status == 401 else "access_denied",
            "Provider access unavailable. Check server credentials.",
            503,
        )
    if status == 429:
        daily = headers.get("x-ratelimit-remaining-requests") == "0" or re.search(
            r"per day|daily|\b[rt]pd\b", body
        )
        if daily:
            if headers.get("x-ratelimit-remaining-requests") == "0":
                delay = max(delay, duration(headers.get("x-ratelimit-reset-requests")))
            return AnalysisError(
                "waiting_quota",
                "Daily provider quota reached. Retry after reset.",
                429,
                math.ceil(delay) or None,
            )
        if not delay:
            delay = duration(headers.get("x-ratelimit-reset-tokens"))
        return AnalysisError(
            "waiting_rate_limit",
            "Waiting for provider capacity.",
            429,
            math.ceil(delay) or None,
        )
    if status == 413 or (
        status == 400
        and re.search(
            "context_length|context length|too many tokens|request too large", body
        )
    ):
        return AnalysisError(
            "input_too_large",
            "Provider input limit reached. Shorten the source or context.",
            413,
        )
    if status in (408, 409) or status >= 500:
        return AnalysisError(
            "provider_unavailable",
            "Provider unavailable. Retry later.",
            503,
            math.ceil(delay) or None,
        )
    if status == 400 and (
        "json_validate_failed" in body
        or "does not match the expected schema" in body
        or "generated json does not match" in body
    ):
        return AnalysisError(
            "strict_mismatch", "Generated JSON did not match the strict schema."
        )
    if (
        status == 400
        and "json_schema" in body
        and re.search("not supported|unsupported|does not support", body)
        and "invalid schema" not in body
    ):
        return AnalysisError("strict_unsupported", "Structured output unavailable.")
    if "schema" in body:
        return AnalysisError("invalid_schema", "Provider rejected the output schema.")
    return AnalysisError(
        "provider_request", "Provider rejected the model or request parameters."
    )


@dataclass
class Credential:
    """One operator-supplied key with its own rate window and health state."""

    client: object
    index: int
    fingerprint: str
    window: deque = field(default_factory=deque)
    blocked_until: float = 0.0
    reason: str = ""
    disabled: bool = False


class Gateway:
    """Shared scheduler for one active credential. Temporary limits wait on it;
    exhausted or rejected credentials advance to the next configured key."""

    def __init__(self, settings: Settings, clients=None):
        self.s = settings
        keys = settings.keys
        if clients is None:
            self.clients = [
                AsyncGroq(
                    api_key=k, max_retries=0, timeout=settings.groq_timeout_seconds
                )
                for k in keys
            ]
            fingerprints = [hashlib.sha256(k.encode()).hexdigest()[:8] for k in keys]
        else:
            self.clients = list(clients)
            fingerprints = [f"local-{i + 1}" for i in range(len(self.clients))]
        self.credentials = [
            Credential(client, i + 1, fingerprints[i])
            for i, client in enumerate(self.clients)
        ]
        self.active = 0 if self.credentials else -1
        self.slots = asyncio.Semaphore(settings.max_concurrency)
        self.daily_usage = {}
        self.outages = 0
        self.outage_until = 0
        self.until = 0
        self.daily = False
        self.factor = 1.0

    @property
    def disabled(self):
        return {c.client for c in self.credentials if c.disabled}

    @property
    def ready_keys(self):
        now = time.monotonic()
        return sum(self._usable(c, now) for c in self.credentials)

    @property
    def available_keys(self):
        return sum(not c.disabled for c in self.credentials)

    def _usable(self, cred, now):
        return not cred.disabled and cred.blocked_until <= now

    def _choose(self, now):
        total = len(self.credentials)
        if not total:
            return None
        for offset in range(total):
            index = (self.active + offset) % total
            cred = self.credentials[index]
            if self._usable(cred, now):
                self.active = index
                return cred
        return None

    def _has_alternative(self, now):
        return any(
            self._usable(c, now)
            for i, c in enumerate(self.credentials)
            if i != self.active
        )

    def _next_wait(self, now):
        waits = [
            c.blocked_until - now
            for c in self.credentials
            if not c.disabled and c.blocked_until > now
        ]
        return min(waits) if waits else None

    def _release(self, run, entry, cost, account):
        reserved = entry[1]
        entry[1] = 0
        if reserved:
            run.spent = max(0, run.spent - reserved)
            account[1] = max(0, account[1] - reserved)
        run.cost = max(0.0, run.cost - cost)

    async def close(self):
        await asyncio.gather(*(c.close() for c in self.clients))

    async def wait(self, run, delay, stage):
        if stage == "retrying" and delay > self.s.provider_queue_max_wait_seconds:
            raise AnalysisError(
                "provider_unavailable",
                "Provider busy. Retry later.",
                503,
                math.ceil(delay),
            )
        if stage == "waiting_quota" or delay > self.s.provider_queue_max_wait_seconds:
            raise AnalysisError(
                stage,
                "Provider capacity exhausted. Retry after reset.",
                429,
                math.ceil(delay),
            )
        previous = run.stage
        run.progress(stage, retry_after=math.ceil(delay), attempt=run.retries)
        await asyncio.sleep(delay)
        run.progress(previous)

    async def send(self, run, payload, reserve):
        s = self.s
        retries = 0
        while True:
            async with self.slots:
                now = time.monotonic()
                previous_index = self.active
                cred = self._choose(now)
                if cred is None:
                    wait = self._next_wait(now)
                    if wait is None:
                        raise AnalysisError(
                            "no_credentials",
                            "No authorized provider credentials available.",
                            503,
                        )
                    raise AnalysisError(
                        "waiting_quota",
                        "All provider keys are cooling down. Retry after reset.",
                        429,
                        max(1, math.ceil(wait)),
                    )
                if previous_index >= 0 and cred.index != previous_index + 1:
                    run.emit(
                        "stage",
                        {
                            "stage": "switching_key",
                            "key_index": cred.index,
                            "key_total": len(self.credentials),
                        },
                    )
                window = cred.window
                while window and window[0][0] <= now - 60:
                    window.popleft()
                delay = max(0.0, self.until - now)
                stage = "waiting_rate_limit"
                if window and (
                    len(window) >= s.provider_rpm
                    or sum(r[1] for r in window) + reserve > s.provider_tpm
                ):
                    delay = max(delay, window[0][0] + 60 - now)
                if self.outage_until - now > delay:
                    delay = self.outage_until - now
                    stage = "retrying"
                if delay <= 0:
                    if run.spent + reserve > s.analysis_max_tokens_per_job:
                        raise AnalysisError(
                            "job_budget",
                            "Analysis budget reached. Submit a smaller function.",
                            413,
                        )
                    output = payload["max_completion_tokens"]
                    cost = (
                        (reserve - output) * s.input_usd_per_million
                        + output * s.output_usd_per_million
                    ) / 1_000_000
                    if (
                        s.analysis_max_cost_usd
                        and run.cost + cost > s.analysis_max_cost_usd
                    ):
                        raise AnalysisError(
                            "cost_limit",
                            "Estimated cost exceeds the configured budget.",
                            413,
                        )
                    account = self.daily_usage.get(run.client_id)
                    if not account or account[0] <= now:
                        account = self.daily_usage[run.client_id] = [now + 86400, 0]
                    if account[1] + reserve > s.client_tokens_per_day:
                        raise AnalysisError(
                            "client_budget",
                            "Daily analysis token budget exhausted.",
                            429,
                            math.ceil(account[0] - now),
                        )
                    account[1] += reserve
                    run.cost += cost
                    entry = [now, reserve]
                    window.append(entry)
                    run.spent += reserve
                    run.calls += 1
                    run.save()
                    try:
                        response = await cred.client.chat.completions.create(
                            **payload
                        )
                    except (APIStatusError, APIConnectionError) as exc:
                        error = classify(exc)
                        self._release(run, entry, cost, account)
                        if error.code in ("invalid_key", "access_denied"):
                            cred.disabled = True
                            cred.reason = error.code
                            run.retries += 1
                            if self.available_keys:
                                continue
                            raise AnalysisError(
                                "no_credentials",
                                "No authorized provider credentials available.",
                                503,
                            ) from None
                        if error.code in ("waiting_quota", "credits_exhausted"):
                            cred.blocked_until = now + (
                                error.retry_after or s.groq_quota_cooldown_seconds
                            )
                            cred.reason = error.code
                            if s.groq_quota_failover and self._has_alternative(now):
                                run.retries += 1
                                continue
                            wait = self._next_wait(now)
                            if wait:
                                error.retry_after = max(1, math.ceil(wait))
                            raise error from None
                        if error.code not in (
                            "waiting_rate_limit",
                            "provider_unavailable",
                            "timeout",
                        ):
                            raise error from None
                        delay = error.retry_after or random.uniform(
                            0.5, 2 ** (retries + 1)
                        )
                        if error.status == 429:
                            stage = "waiting_rate_limit"
                            self.until = max(self.until, time.monotonic() + delay)
                        else:
                            stage = "retrying"
                            self.outages += 1
                            if self.outages >= 3:
                                self.outage_until = time.monotonic() + max(10, delay)
                        if retries >= s.groq_max_retries:
                            raise error from None
                        retries += 1
                        run.retries += 1
                    else:
                        self.outages = 0
                        self.outage_until = 0
                        usage = getattr(response, "usage", None)
                        if usage:
                            actual = usage.total_tokens
                            account[1] += actual - reserve
                            run.cost += (
                                (
                                    usage.prompt_tokens * s.input_usd_per_million
                                    + (actual - usage.prompt_tokens)
                                    * s.output_usd_per_million
                                )
                                / 1_000_000
                            ) - cost
                            run.tokens += actual
                            run.spent += actual - reserve
                            entry[1] = actual
                            predicted = max(
                                1, reserve - payload["max_completion_tokens"]
                            )
                            self.factor = max(
                                1,
                                min(
                                    1.5,
                                    0.8 * self.factor
                                    + 0.2 * usage.prompt_tokens / predicted,
                                ),
                            )
                        if not response.choices:
                            raise AnalysisError(
                                "empty_response", "Provider returned no choices."
                            )
                        choice = response.choices[0]
                        if choice.finish_reason == "length":
                            raise AnalysisError(
                                "truncated",
                                "Output truncated. Try quick mode or a smaller function.",
                            )
                        if choice.finish_reason == "content_filter" or getattr(
                            choice.message, "refusal", None
                        ):
                            raise AnalysisError(
                                "refused", "The provider declined this analysis."
                            )
                        return choice.message.content or ""
            await self.wait(run, delay, stage)


@dataclass
class Session:
    gateway: Gateway
    run: Run


async def call_model(client, s, messages, schema, max_tokens):
    model = MODELS.get(s.groq_model, Model(8192, 2048, False, False))
    for strict in [True, False] if model.strict else [False]:
        payload = dict(
            model=s.groq_model,
            temperature=s.groq_temperature,
            messages=messages,
            max_completion_tokens=min(max_tokens, model.output),
        )
        if model.reasoning:
            payload["reasoning_effort"] = "low"
        if strict:
            payload["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": "analysis", "strict": True, "schema": schema},
            }
        else:
            payload["response_format"] = {"type": "json_object"}
            payload["messages"] = [
                {
                    "role": "system",
                    "content": messages[0]["content"]
                    + "\nMatch this JSON schema: "
                    + compact(schema),
                },
                *messages[1:],
            ]
        reserve = (
            math.ceil(budget(messages, schema, s) * client.gateway.factor)
            + payload["max_completion_tokens"]
            + (0 if strict else 32)
        )
        if reserve > ceiling(s):
            raise AnalysisError(
                "input_too_large",
                "Request budget exceeded. Shorten the context or source.",
                413,
            )
        try:
            return await client.gateway.send(client.run, payload, reserve)
        except AnalysisError as exc:
            if not strict or exc.code not in (
                "strict_unsupported",
                "strict_mismatch",
            ):
                raise
