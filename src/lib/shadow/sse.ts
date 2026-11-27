export async function* readSse(body: ReadableStream<Uint8Array>): AsyncGenerator<{ event: string; data: string }> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  let event = ''
  let data: string[] = []
  let done = false
  try {
    while (!done) {
      const chunk = await reader.read()
      done = chunk.done
      pending += done ? decoder.decode() : decoder.decode(chunk.value, { stream: true })
      // Keep a trailing CR until we know whether the next chunk begins with LF.
      const trailingCr = !done && pending.endsWith('\r')
      const lines = (trailingCr ? pending.slice(0, -1) : pending).split(/\r\n|\r|\n/)
      pending = (lines.pop() ?? '') + (trailingCr ? '\r' : '')
      for (const line of lines) {
        if (!line) {
          if (data.length) yield { event: event || 'message', data: data.join('\n') }
          event = ''
          data = []
          continue
        }
        const colon = line.indexOf(':')
        const field = colon === -1 ? line : line.slice(0, colon)
        const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
        if (field === 'event') event = value
        if (field === 'data') data.push(value)
      }
    }
  } finally {
    try {
      if (!done) await reader.cancel()
    } catch {
      // Preserve the original stream error if cancellation also fails.
    } finally {
      reader.releaseLock()
    }
  }
}
