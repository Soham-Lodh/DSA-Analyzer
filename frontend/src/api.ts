import type { AnalysisResponse, AnalyzeInput, TopicDraft, TopicRequest } from './types'

const API = import.meta.env?.VITE_API_URL || '/api'
export type Stage =
  | 'queued'
  | 'validating'
  | 'planning'
  | 'chunking'
  | 'analyzing'
  | 'validating_report'
  | 'preparing_visuals'
  | 'complete'
  | 'synthesizing'
  | 'waiting_rate_limit'
  | 'retrying'
  | 'repairing'
  | 'switching_key'
  | 'reconnecting'
export type StageDetail = {
  index?: number
  total?: number
  retry_after?: number
  attempt?: number
  key_index?: number
  key_total?: number
}

export class ApiError extends Error {
  code: string
  status: number
  resumable: boolean
  constructor(message: string, code = 'error', status = 0, resumable = false) {
    super(message)
    this.code = code
    this.status = status
    this.resumable = resumable
  }
}

export async function* frames(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''
      if (done && buffer.trim()) blocks.push(buffer)
      for (const block of blocks) {
        const event = /^event: *(.*)$/m.exec(block)?.[1]
        const data = [...block.matchAll(/^data: ?(.*)$/gm)].map((m) => m[1]).join('\n')
        if (!event || !data || event === 'heartbeat') continue
        yield { event, id: Number(/^id: *(\d+)/m.exec(block)?.[1]), data: JSON.parse(data) }
      }
      if (done) break
    }
  } finally {
    reader.releaseLock()
  }
}

const pending = 'pandora:pending'
export function pendingKey(input: AnalyzeInput): string | undefined {
  try {
    const job = JSON.parse(sessionStorage.getItem(pending) ?? 'null')
    if (job?.input === JSON.stringify(input) && job.expires > Date.now()) return job.key
  } catch {
    /* session storage may be unavailable */
  }
}
function clearPending() {
  try {
    sessionStorage.removeItem(pending)
  } catch {
    /* memory only */
  }
}
export async function analyze(
  input: AnalyzeInput,
  handlers: {
    onStage: (stage: Stage, detail?: StageDetail) => void
    signal: AbortSignal
    resume?: boolean
  },
): Promise<AnalysisResponse> {
  const { signal, onStage, resume } = handlers
  const key =
    (resume && pendingKey(input)) ||
    Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
  const body = JSON.stringify(input)
  try {
    sessionStorage.setItem(pending, JSON.stringify({ key, input: body, expires: Date.now() + 600000 }))
  } catch {
    /* memory only */
  }
  const cancel = () => {
    clearPending()
    void fetch(API + '/jobs/cancel', {
      method: 'POST',
      headers: { 'X-Analysis-Key': key },
      keepalive: true,
    }).catch(() => {})
  }
  signal.addEventListener('abort', cancel, { once: true })
  let cursor = 0
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        signal.throwIfAborted()
        const response = await fetch(API + '/analyze/stream', {
          method: 'POST',
          body,
          signal,
          headers: {
            'Content-Type': 'application/json',
            'X-Analysis-Key': key,
            'Last-Event-ID': String(cursor),
            'X-Resume': resume && !attempt ? '1' : '0',
          },
        })
        if (!response.ok || !response.body) {
          const error = (await response.json().catch(() => null))?.error
          throw new ApiError(
            error?.message ?? 'Request failed. Try again.',
            error?.code,
            response.status,
            response.status >= 500 || response.status === 429,
          )
        }
        for await (const { event, id, data } of frames(response.body)) {
          if (id) cursor = id
          if (event === 'stage') onStage(data.stage, data)
          if (event === 'complete') {
            clearPending()
            return data
          }
          if (event === 'error' || event === 'cancelled') {
            const wait = data.retry_after ? ' Retry in ' + data.retry_after + 's.' : ''
            throw new ApiError(data.message + wait, data.code, 0, data.resumable)
          }
        }
      } catch (e) {
        if (signal.aborted) throw e
        if (e instanceof ApiError) {
          if (!e.resumable) clearPending()
          throw e
        }
      }
      if (attempt < 2) {
        onStage('reconnecting')
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)))
      }
    }
    throw new ApiError(
      'Connection interrupted. Resume to check this analysis.',
      'stream_interrupted',
      0,
      true,
    )
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}
export async function generateTopicCode(
  input: TopicRequest,
  signal?: AbortSignal,
): Promise<TopicDraft> {
  const response = await fetch(API + '/topic', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
  if (!response.ok) {
    const error = (await response.json().catch(() => null))?.error
    const retry = response.headers.get('Retry-After')
    const wait = response.status === 429 && retry ? ` Retry in ${retry}s.` : ''
    throw new ApiError(
      (error?.message ?? 'Could not write this example. Try again.') + wait,
      error?.code ?? 'error',
      response.status,
      response.status >= 500 || response.status === 429,
    )
  }
  return (await response.json()) as TopicDraft
}
export async function checkHealth() {
  try {
    return (await fetch(API + '/ready')).ok
  } catch {
    return false
  }
}
