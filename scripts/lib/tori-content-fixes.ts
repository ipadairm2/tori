/**
 * Review fixes for the rest of the copied Kotodori content (exams, grammar,
 * kanji, readings): content/tori/content-corrections.tsv, applied while packing
 * so content/kotodori/data stays a verbatim copy. Furigana is written
 * 漢字《かんじ》 in the file and restored to <ruby> markup. Idempotent; a source
 * that reads neither `from` nor `to` fails the build.
 */
export interface ContentFix {
  file: string
  /** dot path inside the file's JSON (or the module's exports) */
  path: string
  from: string
  to: string
}

const RUBY = /<ruby>(.*?)<rp>\(<\/rp><rt>(.*?)<\/rt><rp>\)<\/rp><\/ruby>/g
export const compactRuby = (s: string) => s.replace(RUBY, '$1《$2》')
export const expandRuby = (s: string) =>
  s.replace(/｜?([々〆ヶ㐀-䶿一-鿿0-9０-９]+)《([^》]+)》/g, '<ruby>$1<rp>(</rp><rt>$2</rt><rp>)</rp></ruby>')

const unescape = (s: string) => s.replace(/\\n/g, '\n')

export function parseContentFixes(tsv: string): ContentFix[] {
  return tsv
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((line) => {
      const [file, path, from, to] = line.split('\t')
      return { file, path, from: unescape(from), to: unescape(to) }
    })
}

/** A sentence as a furigana map keys it: plain text plus [kanji, reading] pairs. */
export type Segment = string | [string, string]

/**
 * Exam and reading furigana are looked up by the exact sentence, so a corrected
 * sentence needs its own entry or it silently renders without readings. Every
 * pair whose kanji is still there keeps its reading; the rest is plain text.
 */
export function carryFurigana(map: Record<string, Segment[]>, fixes: ContentFix[]): Record<string, Segment[]> {
  const plain = (s: string) => s.replace(/<\/?u>/g, '')
  for (const fix of fixes) {
    const from = plain(fix.from)
    const to = plain(fix.to)
    if (!map[from] || map[to]) continue
    const out: Segment[] = []
    let at = 0
    for (const segment of map[from]) {
      if (!Array.isArray(segment)) continue
      const found = to.indexOf(segment[0], at)
      if (found < 0) continue
      if (found > at) out.push(to.slice(at, found))
      out.push(segment)
      at = found + segment[0].length
    }
    if (at < to.length) out.push(to.slice(at))
    map[to] = out
  }
  return map
}

export function applyContentFixes<T>(file: string, data: T, fixes: ContentFix[]): T {
  for (const fix of fixes) {
    if (fix.file !== file) continue
    const keys = fix.path.split('.')
    const last = keys.pop()!
    const owner = keys.reduce<any>((node, k) => node?.[k], data)
    const current: unknown = owner?.[last]
    const fail = (why: string) => new Error(`content correction ${file} ${fix.path}: ${why}`)
    if (typeof current !== 'string' && typeof current !== 'number') throw fail('no such value')
    const plain = compactRuby(String(current))
    // ｜ in `to` marks where a ruby base starts after a digit: 30｜分《ぷん》
    const to = fix.to.replaceAll('｜', '')
    if (plain === to) continue
    if (plain !== fix.from) throw fail(`stale, source is “${plain}”`)
    if (typeof current === 'number') owner[last] = Number(to)
    else if (!current.includes('<ruby>')) owner[last] = to
    else {
      // refuse rather than guess when the markup would not survive the round trip;
      // a ｜ means the row's author placed the markup, so the old value need not
      if ((to === fix.to && expandRuby(compactRuby(current)) !== current) || compactRuby(expandRuby(fix.to)) !== to)
        throw fail('furigana markup cannot be rebuilt; mark the ruby base with ｜')
      owner[last] = expandRuby(fix.to)
    }
  }
  return data
}
