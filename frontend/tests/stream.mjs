import test from 'node:test'
import assert from 'node:assert/strict'
import { frames, analyze } from '../src/api.ts'
import { parseComplexity } from '../src/lib/complexity.ts'

test('multiline CRLF, fragmented unicode, heartbeat and final flush', async () => {
  const input =
    'event: heartbeat\ndata: {}\n\nid: 1\r\nevent: stage\r\ndata: {"stage":\r\ndata: "🧩"}\r\n\r\nid: 2\nevent: complete\ndata: {}'
  const stream = new ReadableStream({
    start(c) {
      for (const byte of new TextEncoder().encode(input)) c.enqueue(new Uint8Array([byte]))
      c.close()
    },
  })
  const entries = await Array.fromAsync(frames(stream))
  assert.deepEqual(entries, [
    { id: 1, event: 'stage', data: { stage: '🧩' } },
    { id: 2, event: 'complete', data: {} },
  ])
})
test('interrupted request reconnects with the same key and cursor', async (t) => {
  const headers = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    headers.push(options.headers)
    return new Response(
      headers.length === 1
        ? 'id: 4\nevent: stage\ndata: {"stage":"planning"}\n\n'
        : 'id: 5\nevent: complete\ndata: {"id":"result"}\n\n',
    )
  })
  const output = await analyze(
    { code: 'pass', language: 'python' },
    { signal: new AbortController().signal, onStage: () => {} },
  )
  assert.equal(output.id, 'result')
  assert.equal(headers[1]['Last-Event-ID'], '4')
  assert.equal(headers[0]['X-Analysis-Key'], headers[1]['X-Analysis-Key'])
})
test('cancel uses server capability', async (t) => {
  const controller = new AbortController()
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push([url, options.headers['X-Analysis-Key']])
    if (requests.length === 1) {
      controller.abort()
      controller.signal.throwIfAborted()
    }
    return new Response('{}')
  })
  await assert.rejects(analyze({}, { signal: controller.signal, onStage: () => {} }))
  assert.deepEqual(requests[1], ['/api/jobs/cancel', requests[0][1]])
})
test('chart expressions are allowlisted and never evaluated', () => {
  assert.equal(parseComplexity('O(n log n)')(8), 24)
  assert.equal(parseComplexity('O(n²)')(5), 25)
  assert.equal(parseComplexity('O(V+E)'), undefined)
})
