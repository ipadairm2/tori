import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyCorrections, parseCorrections } from './lib/tori-corrections'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const source = () =>
  ['n5', 'n4'].flatMap((lv) => JSON.parse(read(`content/kotodori/data/${lv}/vocabulary.json`)) as Record<string, any>[])

describe('vocabulary corrections', () => {
  const fixes = parseCorrections(read('content/tori/vocab-corrections.tsv'))

  it('every row still matches the Kotodori source, once', () => {
    expect(fixes.length).toBeGreaterThan(0)
    expect(new Set(fixes.map((f) => `${f.id} ${f.field}`)).size).toBe(fixes.length)
    expect(() => applyCorrections(source(), fixes)).not.toThrow()
  })

  it('leaves part of speech, verb group and adjective type consistent', () => {
    const rows = source()
    applyCorrections(rows, fixes)
    const wrong = rows.filter((r) => {
      const group = /^verb-group([123])$/.exec(r.pos)
      const adj = r.pos === 'adj-i' ? 'i' : r.pos === 'adj-na' ? 'na' : null
      return (r.verbGroup ?? null) !== (group ? Number(group[1]) : null) || (r.adjType ?? null) !== adj || r.pos === 'unknown'
    })
    expect(wrong.map((r) => `${r.id} ${r.kanji} ${r.pos}/${r.verbGroup}/${r.adjType}`)).toEqual([])
  })

  it('refuses a stale row and derives the group from a new part of speech', () => {
    const rows = [{ id: 'x', pos: 'unknown', verbGroup: null, adjType: null, meanings: { vi: 'a' } }]
    expect(() => applyCorrections(rows, [{ id: 'x', field: 'meanings.vi', from: 'b', to: 'c' }])).toThrow(/stale/)
    const fix = { id: 'x', field: 'pos', from: 'unknown', to: 'verb-group1' }
    applyCorrections(rows, [fix])
    expect(rows[0].verbGroup).toBe(1)
    // a source that already carries the fix (ported back to Kotodori) is not stale
    expect(() => applyCorrections(rows, [fix])).not.toThrow()
  })
})
