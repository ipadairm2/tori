/**
 * The verb-chain breakdown in src/lib/data/parse-sentence.ts links endings to
 * grammar points by g_xxx id. Lives in scripts/ because it reads files via
 * node:fs (the source text, so no `@/` imports leak into this tsconfig).
 */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

describe('verb ending grammar links', () => {
  it('only link grammar ids that exist in the grammar index', () => {
    const index = JSON.parse(gunzipSync(readFileSync('public/data/tori/grammar-index.json.gz')).toString()) as Record<
      string,
      unknown
    >
    const ids = readFileSync('src/lib/data/parse-sentence.ts', 'utf8').match(/'g_\d+(?:_\d+)?'/g)?.map((m) => m.slice(1, -1)) ?? []
    expect(ids.length).toBeGreaterThan(10)
    expect(ids.filter((id) => !(id in index))).toEqual([])
  })
})
