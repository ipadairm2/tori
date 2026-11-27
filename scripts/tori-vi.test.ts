/** Integrity of the Vietnamese content (content/tori/vi) against the data it translates. */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(import.meta.dirname, '..')
const json = (...p: string[]) => JSON.parse(readFileSync(join(ROOT, ...p), 'utf8'))
const vi = <T>(name: string): Record<string, T> =>
  existsSync(join(ROOT, 'content', 'tori', 'vi', name)) ? json('content', 'tori', 'vi', name) : {}
const LEVELS = [5, 4, 3, 2, 1]

interface Word {
  id: string
  gloss: string[]
  examples: { ja: string }[]
  senses?: { examples: { ja: string }[] }[]
}
interface Point {
  slug: string
  structure: string[]
  pitfalls: string[]
}

const words = new Map<string, Word & { level: number }>()
const points = new Map<string, Point & { level: number }>()
for (const level of LEVELS) {
  for (const kind of ['verbs', 'vocab']) {
    for (const w of json('src', 'data', kind, `n${level}.json`) as Word[])
      if (!words.has(`${kind}:${w.id}`)) words.set(`${kind}:${w.id}`, { ...w, level })
  }
  for (const g of json('src', 'data', 'grammar', `n${level}.json`) as Point[]) points.set(g.slug, { ...g, level })
}
const all = <T>(kind: string): Record<string, T> => Object.assign({}, ...LEVELS.map((l) => vi<T>(`${kind}-n${l}.json`)))
const viWords = all<string[]>('words')
const viExamples = all<string>('examples')
const viGrammar = all<{ meaning: string; summary: string; structure: string[]; pitfalls: string[] }>('grammar')

/** share of `keys` that have a translation */
const coverage = (keys: string[], map: Record<string, unknown>) =>
  keys.filter((k) => map[k]).length / (keys.length || 1)

describe('Vietnamese content', () => {
  it('translates one meaning per sense of a real word', () => {
    const bad = Object.entries(viWords).filter(([key, senses]) => {
      const w = words.get(key)
      return !w || senses.length !== (w.senses?.length || w.gloss.length) || senses.some((s) => !s.trim())
    })
    expect(bad.slice(0, 5)).toEqual([])
  })

  it('translates real grammar points line for line', () => {
    const bad = Object.entries(viGrammar).filter(([slug, t]) => {
      const g = points.get(slug)
      return !g || !t.summary || t.structure.length !== g.structure.length || t.pitfalls.length !== g.pitfalls.length
    })
    expect(bad.map(([slug]) => slug)).toEqual([])
  })

  it.each([5, 4])('covers N%i words, grammar and examples', (level) => {
    const w = [...words].filter(([, x]) => x.level === level)
    expect(coverage(w.map(([k]) => k), viWords)).toBeGreaterThan(0.97)
    expect(coverage([...points].filter(([, x]) => x.level === level).map(([k]) => k), viGrammar)).toBeGreaterThan(0.97)
    const ex = w.flatMap(([, x]) => [...x.examples, ...(x.senses ?? []).flatMap((s) => s.examples)].map((e) => e.ja))
    expect(coverage(ex, viExamples)).toBeGreaterThan(0.97)
  })

  it('keeps em dashes out of the Vietnamese', () => {
    const text = JSON.stringify([viWords, viExamples, vi('kanji.json')])
    expect(text.includes('—')).toBe(false)
  })
})
