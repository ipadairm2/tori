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
  s.replace(/([々〆ヶ㐀-䶿一-鿿0-9０-９]+)《([^》]+)》/g, '<ruby>$1<rp>(</rp><rt>$2</rt><rp>)</rp></ruby>')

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
    if (plain === fix.to) continue
    if (plain !== fix.from) throw fail(`stale, source is “${plain}”`)
    if (typeof current === 'number') owner[last] = Number(fix.to)
    else if (!current.includes('<ruby>')) owner[last] = fix.to
    else {
      // refuse rather than guess when the markup would not survive the round trip
      if (expandRuby(compactRuby(current)) !== current || compactRuby(expandRuby(fix.to)) !== fix.to)
        throw fail('furigana markup cannot be rebuilt; edit it by hand')
      owner[last] = expandRuby(fix.to)
    }
  }
  return data
}
