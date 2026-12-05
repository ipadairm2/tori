import { useEffect, useState } from 'react'
import type { Gloss } from './gloss'
import { loadGrammarIndex } from './loader'
import type { GrammarIndex } from './types'

export type GrammarTextPart =
  | { kind: 'text'; value: string }
  | { kind: 'id'; id: string }

/**
 * Matches Kotodori grammar ids (e.g. `g_002`, `g_043_1_2`) along with
 * shorthand slash lists (`g_151/152/153`, `g_030_1/030_2`) and ranges
 * (`g_008_1-3`, `g_165-167`), while rejecting prefixed/suffixed tokens like
 * `cg-g_136`, `bag_001`, or `g_136_ex1`.
 */
const GRAMMAR_TOKEN_RE =
  /(?<![A-Za-z0-9_-])(g_\d{1,4}(?:_\d+)*)((?:\/(?:\d{1,4}(?:_\d+)*))+|[-–]\d{1,4})?(?![A-Za-z0-9_])/g

function expandRangeEnd(startId: string, endNum: string): string {
  const lastUnderscore = startId.lastIndexOf('_')
  if (lastUnderscore > 1 && endNum.length < 3) {
    return `${startId.slice(0, lastUnderscore + 1)}${endNum}`
  }
  return `g_${endNum}`
}

/** Split prose into alternating plain-text and Kotodori grammar-id tokens. */
export function splitGrammarRefs(text: string): GrammarTextPart[] {
  if (!text) return []
  const parts: GrammarTextPart[] = []
  let last = 0
  for (const match of text.matchAll(GRAMMAR_TOKEN_RE)) {
    const start = match.index
    const baseId = match[1]
    const tail = match[2]
    if (start > last) {
      parts.push({ kind: 'text', value: text.slice(last, start) })
    }
    parts.push({ kind: 'id', id: baseId })
    if (tail) {
      if (tail.startsWith('/')) {
        for (const num of tail.slice(1).split('/')) {
          parts.push({ kind: 'text', value: '/' })
          parts.push({ kind: 'id', id: `g_${num}` })
        }
      } else {
        const dash = tail[0]
        const endNum = tail.slice(1)
        parts.push({ kind: 'text', value: dash })
        parts.push({ kind: 'id', id: expandRangeEnd(baseId, endNum) })
      }
    }
    last = start + match[0].length
  }
  if (last < text.length) {
    parts.push({ kind: 'text', value: text.slice(last) })
  }
  return parts
}

const EN_PATTERN_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Thể thường của/gi, 'Plain form of'],
  [/(だ\s+)thay(\s+です)/gi, '$1instead of$2'],
  [/Động từ khả năng/gi, 'Potential V'],
  [/Số lượng từ/gi, 'Counter'],
  [/Từ nghi vấn/gi, 'Question word'],
  [/Từ để hỏi/gi, 'Question word'],
  [/Thể từ điển/gi, 'V-dict'],
  [/V\s+thể\s+ば/gi, 'V-ba'],
  [/Thể\s+ば/gi, 'V-ba'],
  [/Thể\s+た/gi, 'V-ta'],
  [/Thể\s+て/gi, 'V-te'],
  [/Thể\s+ない/gi, 'V-nai'],
  [/Thể ý chí/gi, 'Volitional'],
  [/Thể thường/gi, 'Plain'],
  [/Động từ/gi, 'V'],
  [/Danh từ/gi, 'N'],
  [/bỏ\s+(い|ます)/gi, 'drop $1'],
  [/tự動詞/g, '自動詞'],
  [/người\/vật/gi, 'person/animal'],
  [/sự vật/gi, 'thing'],
  [/địa điểm/gi, 'place'],
  [/phủ định/gi, 'negative'],
  [/tần suất/gi, 'frequency'],
  [/số lượng/gi, 'quantity'],
  [/Số tiền/gi, 'Amount'],
  [/thời gian/gi, 'time'],
  [/khả năng/gi, 'potential'],
  [/phương tiện/gi, 'means'],
  [/chủ đề/gi, 'topic'],
  [/hoặc thân/gi, 'or stem'],
  [/số từ/gi, 'number'],
]

const VI_PAREN_RE = /\s*[（(][^()（）]*[À-ỹđĐ][^()（）]*[）)]/g

/**
 * Normalize a Kotodori grammar pattern for the active app language.
 * Leaves `pattern` untouched in Vietnamese mode; in English mode, translates
 * structural Vietnamese labels and strips Vietnamese-only parentheticals.
 * Preserves any inline `<ruby>` markup.
 */
export function formatGrammarPattern(pattern: string, gloss: Gloss): string {
  if (gloss === 'vi' || !pattern) return pattern
  let out = pattern
  for (const [re, replacement] of EN_PATTERN_REPLACEMENTS) {
    out = out.replace(re, replacement)
  }
  out = out.replace(VI_PAREN_RE, '')
  return out.replace(/\s{2,}/g, ' ').trim()
}

let cachedIndex: GrammarIndex | null = null

/**
 * Loads `public/data/tori/grammar-index.json.gz` once per session via
 * `loadGrammarIndex()`. Subsequent mounts receive the cached index synchronously.
 */
export function useGrammarIndex(): GrammarIndex | null {
  const [index, setIndex] = useState<GrammarIndex | null>(cachedIndex)
  useEffect(() => {
    if (cachedIndex) {
      setIndex(cachedIndex)
      return
    }
    let alive = true
    loadGrammarIndex()
      .then((data) => {
        cachedIndex = data
        if (alive) setIndex(data)
      })
      .catch(() => {
        /* degrade cleanly if offline/unloaded */
      })
    return () => {
      alive = false
    }
  }, [])
  return index
}
