import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { applyContentFixes, parseContentFixes } from './lib/tori-content-fixes'

const root = join(import.meta.dirname, '..')
const source = (file: string) => join(root, 'content', 'kotodori', 'data', file)

describe('content corrections', () => {
  const fixes = parseContentFixes(readFileSync(join(root, 'content', 'tori', 'content-corrections.tsv'), 'utf8'))

  it('every row names a value that still reads `from` (or already `to`)', async () => {
    expect(new Set(fixes.map((f) => `${f.file}#${f.path}`)).size).toBe(fixes.length)
    for (const file of new Set(fixes.map((f) => f.file))) {
      const data = file.endsWith('.json')
        ? JSON.parse(readFileSync(source(file), 'utf8'))
        : structuredClone({ ...((await import(pathToFileURL(source(file)).href)) as object) })
      expect(() => applyContentFixes(file, data, fixes)).not.toThrow()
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
})
