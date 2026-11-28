import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { applyContentFixes, carryFurigana, parseContentFixes } from './lib/tori-content-fixes'

const root = join(import.meta.dirname, '..')
const source = (file: string) => join(root, 'content', 'kotodori', 'data', file)

describe('content corrections', () => {
  const fixes = parseContentFixes(readFileSync(join(root, 'content', 'tori', 'content-corrections.tsv'), 'utf8'))

  it('every row names a value that still reads `from` (or already `to`)', async () => {
    expect(new Set(fixes.map((f) => `${f.file}#${f.path}`)).size).toBe(fixes.length)
    // modules also export helpers, which cannot be cloned and are never corrected
    const exportedData = async (file: string) =>
      structuredClone(
        Object.fromEntries(
          Object.entries((await import(pathToFileURL(source(file)).href)) as object).filter(([, v]) => typeof v !== 'function'),
        ),
      )
    for (const file of new Set(fixes.map((f) => f.file))) {
      const data = file.endsWith('.json') ? JSON.parse(readFileSync(source(file), 'utf8')) : await exportedData(file)
      expect(() => applyContentFixes(file, data, fixes)).not.toThrow()
    }
  })

  it('no corrected sentence loses its furigana', () => {
    const plain = (s: string) => s.replace(/<\/?u>/g, '')
    for (const file of ['exams/exam-furigana.json', 'reading-furigana.json']) {
      const map = carryFurigana(JSON.parse(readFileSync(source(file), 'utf8')), fixes)
      const lost = fixes.filter((f) => map[plain(f.from)] && !map[plain(f.to)])
      expect(lost.map((f) => `${f.file} ${f.path}`)).toEqual([])
      for (const f of fixes) {
        const segments = map[plain(f.to)]
        if (segments) expect(segments.map((s) => (Array.isArray(s) ? s[0] : s)).join('')).toBe(plain(f.to))
      }
    }
  })

  it('keeps each grammar example’s ja in step with the ruby that is shown', () => {
    const strip = (html: string) => html.replace(/<rp>\(<\/rp><rt>.*?<\/rt><rp>\)<\/rp>|<\/?ruby>/g, '')
    const pairs = (data: unknown, out: string[] = []): string[] => {
      if (data && typeof data === 'object') {
        const o = data as Record<string, unknown>
        if (typeof o.ja === 'string' && typeof o.jaRuby === 'string' && o.jaRuby && strip(o.jaRuby) !== o.ja) out.push(o.ja)
        for (const v of Object.values(o)) pairs(v, out)
      }
      return out
    }
    for (const file of ['n5/grammar.json', 'n4/grammar.json']) {
      const before = pairs(JSON.parse(readFileSync(source(file), 'utf8')))
      const after = pairs(applyContentFixes(file, JSON.parse(readFileSync(source(file), 'utf8')), fixes))
      // nothing new may disagree (one pair already does in the Kotodori source)
      expect(after.filter((ja) => !before.includes(ja))).toEqual([])
    }
  })

  it('keeps furigana markup and number types, and is safe to apply twice', () => {
    const data = { q: { answerIndex: 1, ja: '<ruby>明日<rp>(</rp><rt>あした</rt><rp>)</rp></ruby>は雨だ' } }
    const rows = [
      { file: 'x', path: 'q.answerIndex', from: '1', to: '2' },
      { file: 'x', path: 'q.ja', from: '明日《あした》は雨だ', to: '明日《あす》は雨《あめ》だ' },
    ]
    applyContentFixes('x', data, rows)
    applyContentFixes('x', data, rows)
    expect(data.q.answerIndex).toBe(2)
    expect(data.q.ja).toContain('<rt>あす</rt>')
    expect(() => applyContentFixes('x', { q: { answerIndex: 3, ja: '' } }, rows)).toThrow(/stale/)
  })

  it('places a ruby base after a digit where ｜ says', () => {
    const data = { ja: '30<ruby>分<rp>(</rp><rt>ふん</rt><rp>)</rp></ruby>' }
    const row = { file: 'x', path: 'ja', from: '30分《ふん》', to: '30分《ぷん》' }
    expect(() => applyContentFixes('x', { ...data }, [row])).toThrow(/｜/)
    const rows = [{ ...row, to: '30｜分《ぷん》' }]
    applyContentFixes('x', data, rows)
    applyContentFixes('x', data, rows)
    expect(data.ja).toBe('30<ruby>分<rp>(</rp><rt>ぷん</rt><rp>)</rp></ruby>')
  })
})
