import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

from . import service
from .config import get_settings
from .jobs import Jobs, identity
from .limiter import RateLimiter
from .provider import Gateway, Run, Session
from .schemas import AnalysisResponse, AnalyzeRequest, TopicDraft, TopicRequest
from .service import AnalysisError

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("pandora")
settings = get_settings()

LANGUAGES = [
    "python",
    "c",
    "cpp",
    "java",
    "javascript",
    "typescript",
    "go",
    "rust",
    "csharp",
    "kotlin",
    "swift",
    "pseudocode",
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    gateway = Gateway(settings)
    app.state.direct = 0
    app.state.gateway = gateway
    app.state.jobs = Jobs(gateway, settings)
    app.state.limiter = RateLimiter(settings)
    try:
        yield
    finally:
        await app.state.jobs.close()
        await gateway.close()


app = FastAPI(
    title="Pandora Algorithm Analysis API",
    version="1.0.0",
    description="Static algorithm inspection and structured analysis. No code execution.",
    lifespan=lifespan,
)


class BodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        limit = settings.analysis_max_input_bytes
        body = bytearray()
        while True:
            msg = await receive()
            if msg["type"] == "http.disconnect":
                return
            if len(body) + len(msg["body"]) > limit:
                response = JSONResponse(
                    {
                        "error": {
                            "code": "payload_too_large",
                            "message": f"Request exceeds {limit} bytes. Submit less code.",
                        }
                    },
                    413,
                )
                return await response(scope, receive, send)
            body.extend(msg["body"])
            if not msg.get("more_body"):
                break
        pending = True

        async def replay():
            nonlocal pending
            if pending:
                pending = False
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, exc):
    error = exc.errors()[0]
    field = str(error["loc"][-1])
    limit = error.get("ctx", {}).get("max_length")
    message = (
        f"Limit {field} to {limit} characters."
        if limit
        else "Check the language, source code and analysis options."
    )
    return JSONResponse({"error": {"code": "invalid_input", "message": message}}, 422)


@app.middleware("http")
async def guard(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.exception_handler(AnalysisError)
async def analysis_error(_: Request, exc: AnalysisError):
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
    return JSONResponse(
        {"error": {"code": exc.code, "message": exc.message}},
        exc.status,
        headers=headers,
    )


def client_id(request: Request) -> str:
    if settings.trust_forwarded_for:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def enforce_limits(request: Request, body: AnalyzeRequest | None = None) -> None:
    request.state.identity = client_id(request)
    wait = request.app.state.limiter.check(request.state.identity)
    if wait is not None:
        raise AnalysisError(
            "rate_limited",
            f"Too many analyses. Try again in {wait} seconds.",
            429,
            wait,
        )
    if body is not None:
        context = sum(
            len(value or "")
            for value in (
                body.problem_statement,
                body.constraints,
                body.sample_input,
                body.expected_output,
            )
        )
        if len(body.code) + context > settings.max_total_chars:
            raise AnalysisError(
                "payload_too_large",
                f"Limit code and context to {settings.max_total_chars} characters.",
                413,
            )
    if not settings.keys:
        raise AnalysisError(
            "not_configured", "GROQ_API_KEY is not set on the server.", 503
        )


@app.get("/api/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/api/ready")
async def ready() -> dict:
    gateway = app.state.gateway
    configured = len(gateway.credentials)
    if not configured or gateway.available_keys == 0:
        reason = "missing_api_key" if not configured else "keys_unavailable"
        return JSONResponse({"status": "not_ready", "reason": reason}, 503)
    return {
        "status": "ready",
        "model": settings.groq_model,
        "keys_configured": configured,
        "keys_ready": gateway.ready_keys,
        "keys_cooling": gateway.available_keys - gateway.ready_keys,
    }


@app.get("/api/languages")
async def languages() -> dict:
    return {"languages": LANGUAGES}


@app.post("/api/topic", response_model=TopicDraft)
async def topic_endpoint(request: Request, body: TopicRequest) -> TopicDraft:
    await enforce_limits(request)
    jobs = request.app.state.jobs
    if jobs.running + request.app.state.direct >= settings.max_jobs:
        raise AnalysisError("queue_full", "Queue full. Retry later.", 503)
    request.app.state.direct += 1
    try:
        async with asyncio.timeout(min(settings.analysis_max_runtime_seconds, 180)):
            return await service.generate_topic_code(
                Session(
                    request.app.state.gateway, Run(client_id=request.state.identity)
                ),
                settings,
                body,
            )
    except TimeoutError:
        raise AnalysisError(
            "deadline", "Generation time limit reached. Try again.", 504
        ) from None
    finally:
        request.app.state.direct -= 1


@app.post("/api/analyze", response_model=AnalysisResponse)
async def analyze_endpoint(request: Request, body: AnalyzeRequest) -> AnalysisResponse:
    await enforce_limits(request, body)
    jobs = request.app.state.jobs
    if jobs.running + request.app.state.direct >= settings.max_jobs:
        raise AnalysisError("queue_full", "Queue full. Retry later.", 503)
    request.app.state.direct += 1
    try:
        async with asyncio.timeout(settings.analysis_max_runtime_seconds):
            return await service.analyze(
                Session(
                    request.app.state.gateway, Run(client_id=request.state.identity)
                ),
                settings,
                body,
            )
    except TimeoutError:
        raise AnalysisError("deadline", "Analysis time limit reached.", 504) from None
    finally:
        request.app.state.direct -= 1


@app.post("/api/analyze/stream")
async def analyze_stream_endpoint(
    request: Request, body: AnalyzeRequest
) -> StreamingResponse:
    jobs = request.app.state.jobs
    job = await jobs.submit(request, body, enforce_limits)
    tracked = "x-analysis-key" in request.headers
    after = request.headers.get("last-event-id", "0")

    async def events():
        try:
            async for item in job.stream(
                int(after) if after.isdigit() and len(after) < 12 else 0
            ):
                yield item
        finally:
            if not tracked:
                jobs.active.pop(job.key, None)
                await job.cancel()

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@app.post("/api/jobs/cancel")
async def cancel(request: Request):
    jobs = request.app.state.jobs
    key = identity(request)
    job = jobs.active.get(key)
    if job:
        await job.cancel()
    elif jobs.directory:
        (jobs.directory / f"{key}.json").unlink(missing_ok=True)
    return {"status": "cancelled"}


app.add_middleware(BodyLimit)
app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=6)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Analysis-Key", "X-Resume", "Last-Event-ID"],
    allow_credentials=False,
    max_age=600,
)
