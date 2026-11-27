import { expect, it } from 'vitest'
import { readSse } from './sse'

it('decodes split UTF-8 and CRLF, joins data lines, and ignores incomplete events', async () => {
  const bytes = new TextEncoder().encode('\uFEFF: comment\r\nevent: ready\r\n' +
    'data: 日本語\r\ndata: tiếng Việt\r\n\r\ndata:\r\rdata: incomplete')
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  })
  const events = []
  for await (const event of readSse(body)) events.push(event)
  expect(events).toEqual([
    { event: 'ready', data: '日本語\ntiếng Việt' },
    { event: 'message', data: '' },
  ])
  expect(body.locked).toBe(false)
})

it('cancels the reader when the consumer stops early', async () => {
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: done\n\n'))
    },
    cancel() { cancelled = true },
  })
  const events = readSse(body)
  expect((await events.next()).value).toEqual({ event: 'message', data: 'done' })
  await events.return(undefined)
  expect(cancelled).toBe(true)
  expect(body.locked).toBe(false)
})
