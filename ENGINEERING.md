# Baseline findings at 1f38cff

Workspace submits through api.ts to FastAPI POST SSE. service.run_analysis splits by characters, digests sequentially, then serializes all outlines into one unbounded synthesis prompt. The report schema alone is 13,618 compact JSON characters. Input context, schema and output reservations are absent from routing. Provider 429 loses reset information, SDK retries obscure waits, one schema failure changes strictness globally, and repairs omit the failed output. CHUNK_MAX_TOKENS differs between settings and the template. Streaming bypasses the nonstream deadline and semaphore. The browser only handles LF frames and saves results in sessionStorage. Ctrl/Cmd+Enter is global. A clean checkout fails TypeScript because lib/ excludes three imported modules.

Target one FastAPI worker with separate static React hosting. Use job-scoped checkpoints, shared provider limits and explicit cancellation. Preserve palette and report structure while improving scan order, visual feedback and accessibility.

## Behavior by failure mode

| Condition | Baseline | Current behavior |
|---|---|---|
| Small request | Character cutoff | One call when messages, schema, context, estimated overhead and completion fit |
| Long file | Fixed character splits | Python AST boundaries, block and line fallback, exact byte spans, labeled fragments and symbol links |
| Large outline | One final request | Smaller report sections and bounded reductions of anchored evidence |
| 413 or context rejection | Abort | Replan a direct request or subdivide the affected part. Reject impossible context and excessive part counts |
| Temporary 429 | SDK retry or fail | Cooldown and Retry-After on the active key, released provider slot, same unfinished task |
| Daily quota, hard quota or unpaid balance | Generic error | Quarantine the key until reset. With `GROQ_QUOTA_FAILOVER=true`, continue the same job on the next configured key; otherwise return a recoverable quota error |
| 401 or 403 | Fail | Disable the unusable key and continue with another configured key. Explicit refusals stop |
| Unsupported strict JSON | Process-wide downgrade | Local JSON object fallback for an explicit incompatibility. Invalid schemas remain errors |
| Timeout, connection, 408, 409, 5xx | Overlapping retry ownership | One bounded retry owner with jitter, outage cooldown and wall deadline |
| Truncated completion | JSON repair | Divide report into three schemas or subdivide digest. Persistent truncation returns an error |
| Malformed or inconsistent evidence | Generic retry | One bounded repair per task with validation details and an excerpt. Invalid data stays out of reports |
| Reconnect or cancellation | Browser-only abort | Capability-based replay, explicit server cancellation and optional isolated recovery files |
| Provider or worker restart | Work lost | Reuse completed compatible digests and sections on resubmission with configured persistent storage |
| Large source rendering | All lines rendered on every step | Windowed source rows and focused citation jumps |

## File map

- backend/app/main.py owns the API guards and stream lifecycle. jobs.py owns single-worker jobs, deadlines, numbered events and expiry.
- config.py and provider.py handle settings, credentials, error classification, token reservations, estimated cost and shared pacing. chunks.py, prompt.py and service.py plan and synthesize. schemas.py and inspect.py check evidence and syntax.
- frontend/src/api.ts, store.ts, pages/Workspace.tsx and components/CodeEditor.tsx and Loader.tsx implement the job controls and editor. The tracked lib directory supplies editor integration, examples and chart calculations.
- App.tsx, index.css, favicon.svg, the public pages, SearchDemo and report components preserve the green palette and add interactive explanations. The interface uses the Apple design guidance on [layout](https://developer.apple.com/design/human-interface-guidelines/layout), [feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), [progress](https://developer.apple.com/design/human-interface-guidelines/progress-indicators), [charts](https://developer.apple.com/design/human-interface-guidelines/charts) and [motion](https://developer.apple.com/design/human-interface-guidelines/motion).
- frontend/prerender.mjs and src/prerender.tsx generate public HTML, route metadata and discovery files. Tests live in each service's tests directory. The root ignore exception keeps the frontend library in Git.

## Limits and measurement

The server accepts at most 60,000 source characters, 60,000 combined characters by default and 300,000 JSON bytes by default. The planner estimates tokens from serialized UTF-8 size and safety margin, then adapts reservations from reported usage. This is an estimate. Metered deployments can configure both per-million prices and an estimated job cost ceiling. Actual provider billing, split input/output quotas and external usage are authoritative. Unknown models use conservative JSON object defaults. The default 600-second deadline may end a long analysis before quota becomes available.

The application uses one active model and one active credential at a time from an operator-configured pool. Each credential has its own request and token window and a hard-quota cooldown. A temporary 429 waits on the active key. Hard quota, credit exhaustion or 401/403 advances to the next usable key; finished digests and sections stay in the job checkpoints, so the replacement key starts at the unfinished request. When every key is capped the job ends with a recoverable quota error. Job budgets, client budgets and cost limits are shared across the pool. Organization ownership is not discovered from keys: same-organization keys share quota at the provider even though this process schedules them separately, so configure only credentials that may process the same submissions. There is no automated cross-provider routing. Job checkpoint compatibility depends on the model, normalized input and pipeline version. Bump the version in jobs.py when changing the prompt or schema incompatibly. Keep deployments single-worker until admission, quotas, leases and event history can be coordinated. Per-client accounting uses process-local IP windows and resets on restart. Protect a public deployment with trusted ingress and access controls.

Summaries can lose detail. A positive verdict based only on summaries becomes unverified. Cross-language dependency hints are heuristic, and citation checks cannot establish semantic truth. Submitted code and problem context go to Groq. Local checkpoints exclude the original request body, although generated text may repeat source. Avoid sensitive submissions.

Offline smoke benchmark with synthetic Python and deterministic fake provider replies, one warm-up and ten timed runs. The fake bypasses network and real quota waits. Reserved estimates include completion ceilings. Durations measure local orchestration only.

| Characters | Primary parts | Model calls | Estimated reserved tokens across calls | Local median |
|---:|---:|---:|---:|---:|
| 66 | 1 | 1 | 7,274 | 1.34 ms |
| 12,066 | 2 | 3 | 17,512 | 26.16 ms |
| 54,066 | 6 | 7 | 47,106 | 122.55 ms |

The production build code-splits routes, defers charts until they scroll into view and prefetches route chunks on hover or focus. Monaco remains the largest lazy chunk. The backend compresses non-streaming JSON responses above 1 KB with gzip and excludes Server-Sent Events. Validate real latency, crawlability, provider limits and output accuracy on the deployed origins.
