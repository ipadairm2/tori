/**
 * Integrity suite for the Kotodori → mono grammar map (content/tori/grammar-map.json).
 * Verifies every Kotodori N5/N4 grammar point is accounted for, no stale/unknown
 * ids exist, and every non-null slug resolves to an authored mono grammar entry.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { GrammarEntry } from '../src/lib/data/types'

const ROOT = join(import.meta.dirname, '..')
const KOTO_DIR = join(ROOT, 'content', 'kotodori', 'data')
const MONO_DIR = join(ROOT, 'src', 'data', 'grammar')
const MAP_PATH = join(ROOT, 'content', 'tori', 'grammar-map.json')

interface KotoGrammarRow {
  id: string
}

const kotoRows: KotoGrammarRow[] = [
  ...(JSON.parse(readFileSync(join(KOTO_DIR, 'n5', 'grammar.json'), 'utf8')) as KotoGrammarRow[]),
  ...(JSON.parse(readFileSync(join(KOTO_DIR, 'n4', 'grammar.json'), 'utf8')) as KotoGrammarRow[]),
]
const kotoIds = new Set(kotoRows.map((r) => r.id))

const monoSlugs = new Set<string>()
for (const level of [5, 4, 3, 2, 1] as const) {
  const entries = JSON.parse(
    readFileSync(join(MONO_DIR, `n${level}.json`), 'utf8'),
  ) as GrammarEntry[]
  for (const e of entries) monoSlugs.add(e.slug)
}

const grammarMap = JSON.parse(readFileSync(MAP_PATH, 'utf8')) as Record<string, string | null>

describe('tori grammar map integrity', () => {
  it('covers all 270 Kotodori grammar ids with no missing or unknown keys', () => {
    expect(kotoIds.size).toBe(270)
    const mapKeys = Object.keys(grammarMap)
    const missing = [...kotoIds].filter((id) => !(id in grammarMap))
    const unknown = mapKeys.filter((id) => !kotoIds.has(id))
    expect(missing).toEqual([])
    expect(unknown).toEqual([])
    expect(mapKeys.length).toBe(270)
  })

  it('maps every non-null value to an existing mono grammar slug', () => {
    const invalid: string[] = []
    for (const [id, slug] of Object.entries(grammarMap)) {
      if (slug === null) continue
      if (typeof slug !== 'string' || !monoSlugs.has(slug)) {
        invalid.push(`${id} -> ${String(slug)}`)
      }
    }
    expect(invalid).toEqual([])
  })

  it('maps a substantial majority of Kotodori grammar points to mono slugs', () => {
    const mappedEntries = Object.entries(grammarMap).filter(([, slug]) => slug !== null)
    const uniqueSlugs = new Set(mappedEntries.map(([, slug]) => slug))
    console.log(
      `tori-grammar-map: ${mappedEntries.length}/${kotoIds.size} mapped (${uniqueSlugs.size} distinct mono slugs)`,
    )
    expect(mappedEntries.length).toBeGreaterThanOrEqual(200)
  })
})
