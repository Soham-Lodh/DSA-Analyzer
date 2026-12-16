# Pandora

Pandora explains algorithms in 12 languages with source references, growth curves, inferred walkthroughs, edge cases and optimization suggestions. The backend never executes submissions. Treat model findings as review suggestions.

## Run locally

Install Python 3.12 with uv and Node 24 with npm. Run each service from its own terminal.

```sh
cd backend
uv sync --frozen
cp .env.example .env
# Set GROQ_API_KEY or GROQ_API_KEYS in backend/.env
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1
```

```sh
cd frontend
npm ci
npm run dev
```

Open [the workspace](http://localhost:5173/analyze). Vite forwards development API requests to port 8000. No database, Redis, shared queue or response cache is required.

## Production migration

1. Copy changed settings from [backend/.env.example](backend/.env.example). A single existing key still works. Alternatively set `GROQ_API_KEYS=first,second` with authorized credentials. The legacy key comes first; whitespace, blank entries and duplicates are removed. One key is active at a time with its own request and token window. Temporary 429 throttling waits on that key. A daily or hard quota, credit exhaustion or 401/403 quarantines it and moves unfinished work to the next key without repeating finished parts. If every key is capped, the job pauses with a recoverable error until a key resets or the process restarts. Keys belonging to the same organization share one quota, so extra keys do not multiply that quota. `GROQ_QUOTA_FAILOVER=false` stops on hard quota instead. Check that every configured credential may process the same submissions.
2. Remove old `SINGLE_SHOT_CHARS` and `CHUNK_CHARS` overrides to use adaptive defaults. Explicit legacy limits still force earlier splitting, with chunk size now measured in UTF-8 bytes. Set `REQUEST_TOKENS`, `PROVIDER_TPM` and `PROVIDER_RPM` from your [Groq limits](https://console.groq.com/settings/limits). The example uses an 8,000-token operational ceiling. GPT-OSS 120B has separate [model limits](https://console.groq.com/docs/model/openai/gpt-oss-120b). Per-key limits are configured globally for the pool. On transient throttling, wait for the active key's window. On hard exhaustion, the next configured key is used when failover is enabled. See [rate limits](https://console.groq.com/docs/rate-limits) and [acceptable use](https://console.groq.com/docs/legal/ai-policy).
3. Run one long-lived FastAPI worker. Set `ALLOWED_ORIGINS` to exact frontend origins. Only enable forwarded headers behind a trusted proxy that overwrites them. Disable response buffering for SSE, permit the custom headers and allow the configured job deadline. The API sends a heartbeat every 12 seconds while waiting. Use HTTPS. Readiness checks configured credentials locally and cannot verify remote balance.
4. Leave `CHECKPOINT_DIR` blank for memory-only operation. For restart recovery use a private persistent volume outside the web root and project directory. Run a single process with exclusive access. Recovery files use atomic replacement and may contain sensitive model excerpts. Use encrypted storage, restrict access and exclude them from backups. Cleanup runs at startup and at intervals of up to 30 seconds while the service runs. Expired data may remain on an offline volume. There is no automatic worker restart or cross-replica coordination.
5. Build the frontend separately with `VITE_API_URL=https://api.example.org/api` and `VITE_SITE_URL=https://example.org` replaced by your actual URLs. Run `npm run build` and serve `frontend/dist` with directory indexes before SPA fallback. Public routes receive prerendered HTML with canonical URLs, Open Graph and Twitter metadata, JSON-LD structured data and a generated sitemap. `og.png`, `favicon.svg`, `logo.svg`, `site.webmanifest` and `apple-touch-icon.png` live in `frontend/public`. Workspace and report HTML contain no user data and specify noindex. Verify the public URLs after deployment.

## API and recovery

- GET /api/health, /api/ready and /api/languages remain available. Readiness reports key counts and cooling keys, never credential values. Local [OpenAPI documentation](http://127.0.0.1:8000/docs) describes the submission fields.
- POST /api/analyze returns one validated response. POST /api/analyze/stream accepts the same JSON and emits numbered stage, heartbeat (unnumbered), complete, error or cancelled events. Untracked streams are tied to the connection.
- The browser generates a random 32-byte hexadecimal X-Analysis-Key header. Treat it as a bearer secret and exclude it from access logs. Resubmit the same payload and header with Last-Event-ID to reconnect. A different payload for a live key receives 409. X-Resume set to 1 retries recoverable failures under the original budget. POST /api/jobs/cancel uses the same key to cancel work and clear checkpoints.
- The tab holds the draft, pending submission and last report in session storage. Pending recovery is available for ten minutes by default. The server retains tracked results briefly for replay. If the server restarts, resubmit unchanged input with the original key to reuse compatible on-disk checkpoints before the job deadline. In-flight work may be repeated. Memory-only restarts, expired jobs and model or version changes can require a fresh run. A long daily reset usually outlasts the default recovery window.

## Editor

With editor focus use Ctrl or Command plus Enter to analyze, S to save the draft, Shift F to toggle fullscreen, and Escape to exit. Monaco supports Find, comment toggling, undo and the F1 command palette. Formatting depends on an installed language provider. The fallback textarea exposes the analysis, save and fullscreen commands.

## Checks

```sh
cd backend
uv run python -m pytest -q
PYTHONPATH=. uv run python tests/benchmark.py
cd ../frontend
npm test
npx tsc -b
npx eslint src
npm run build
```

See [engineering notes](ENGINEERING.md) for failure behavior, architecture, benchmark conditions and deployment limits.
