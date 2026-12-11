/**
 * Sentence translation between Japanese and the app language (English or
 * Vietnamese) for the parser — free, keyless, tiny payloads.
 *
 * Provider chain: Google's unofficial gtx endpoint (Google-quality, CORS-open,
 * but undocumented and revocable) → MyMemory (official free API, daily cap,
 * weaker Japanese) → reject, and the UI falls back to an external Google
 * Translate link. Results are cached per direction+sentence for the session;
 * failures are never cached so a transient outage doesn't poison retries.
 */
import { getGloss } from '@/lib/tori/gloss'

export interface Translation {
  text: string
  provider: 'google' | 'mymemory'
}

const TIMEOUT_MS = 6000
/** keyed `${sl}-${tl}:${sentence}` — the two directions never collide */
const cache = new Map<string, Translation>()

/**
 * gtx returns nested arrays: data[0] is one [translated, source, ...] chunk
 * per sentence — concatenate them all, not just the first.
 */
export function parseGtxResponse(json: unknown): string {
  const chunks = (json as unknown[])?.[0]
  if (!Array.isArray(chunks)) throw new Error('unexpected gtx shape')
  return chunks
    .map((c) => (Array.isArray(c) && typeof c[0] === 'string' ? c[0] : ''))
    .join('')
}

/** MyMemory reports errors as HTTP 200 — responseStatus is the real signal. */
export function parseMyMemoryResponse(json: unknown): string {
  const r = json as { responseStatus?: number; responseData?: { translatedText?: unknown } }
  if (r?.responseStatus !== 200 || typeof r.responseData?.translatedText !== 'string') {
    throw new Error('mymemory error response')
  }
  return r.responseData.translatedText
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

async function fromGoogle(sentence: string, sl: string, tl: string): Promise<Translation> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(sentence)}`
  const text = parseGtxResponse(await fetchJson(url))
  if (!text.trim()) throw new Error('empty translation')
  return { text, provider: 'google' }
}

async function fromMyMemory(sentence: string, sl: string, tl: string): Promise<Translation> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(sentence)}&langpair=${sl}|${tl}`
  const text = parseMyMemoryResponse(await fetchJson(url))
  if (!text.trim()) throw new Error('empty translation')
  return { text, provider: 'mymemory' }
}

async function translate(sentence: string, sl: string, tl: string): Promise<Translation> {
  const key = `${sl}-${tl}:${sentence}`
  const hit = cache.get(key)
  if (hit) return hit
  const result = await fromGoogle(sentence, sl, tl).catch(() => fromMyMemory(sentence, sl, tl))
  cache.set(key, result)
  return result
}

/** ja → app language: the JP mode's Translation section. */
export function translateSentence(sentence: string): Promise<Translation> {
  return translate(sentence, 'ja', getGloss())
}

/** app language → ja: the reverse mode's input step — the result feeds the parser. */
export function translateToJapanese(sentence: string): Promise<Translation> {
  return translate(sentence, getGloss(), 'ja')
}

/** a batch stays well under gtx's GET URL limit and its rate limit */
const BATCH_CHARS = 1500
const BATCH_LINES = 20

/** Groups line indices into batches whose `\n`-joined text fits the limits. */
export function batchLines(lines: string[], maxChars = BATCH_CHARS, maxLines = BATCH_LINES): number[][] {
  const batches: number[][] = []
  let batch: number[] = []
  let size = 0
  lines.forEach((line, i) => {
    const added = batch.length === 0 ? line.length : size + 1 + line.length
    if (batch.length > 0 && (added > maxChars || batch.length === maxLines)) {
      batches.push(batch)
      batch = []
    }
    size = batch.length === 0 ? line.length : size + 1 + line.length
    batch.push(i)
  })
  if (batch.length > 0) batches.push(batch)
  return batches
}

/**
 * ja → app language for many lines (a shadow transcript): one gtx request per
 * batch, split back by line. A batch whose answer has a different line count
 * is retranslated one line at a time, so lines never shift. Rejects on the
 * first batch that fails both providers; earlier batches were delivered.
 */
export async function translateLines(
  lines: string[],
  onBatch: (indices: number[], texts: string[]) => void,
): Promise<void> {
  const flat = lines.map((line) => line.replace(/\s*\n\s*/g, ' '))
  for (const indices of batchLines(flat)) {
    let texts: string[] = []
    try {
      const { text } = await fromGoogle(indices.map((i) => flat[i]).join('\n'), 'ja', getGloss())
      texts = text.split('\n').map((t) => t.trim())
    } catch {
      // fall through to the per-line path
    }
    if (texts.length !== indices.length) {
      texts = []
      for (const i of indices) texts.push((await translateSentence(flat[i])).text)
    }
    onBatch(indices, texts)
  }
}
