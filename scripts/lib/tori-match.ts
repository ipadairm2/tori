/**
 * Joins Kotodori words onto mono's lexicon (JLPT tier + Beyond tier) so both
 * apps share one word id. A join needs written form AND reading to agree —
 * kanji-only joins mis-pair homographs (方 かた/ほう, 上手 じょうず/うわて).
 */
import { deconjugate } from '../../src/lib/data/deconjugate'

export interface LexRow {
  id: string
  kind: 'verbs' | 'vocab'
  kanji: string
  kana: string
  /** 1–5 = JLPT tier, 0 = Beyond */
  level: number
}

/**
 * Kotodori notation → plain dictionary candidates:
 * ［optional］ parts (with and without), （alternate） dropped, leading ～ and
 * trailing 。 stripped. Returns [] for 、-lists (これ、それ、あれ are phrases).
 */
export function surfaceVariants(s: string): string[] {
  const base = s.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').replace(/^[～〜~]+/, '').replace(/[。！？!?]+$/, '').trim()
  if (!base || /[、,]/.test(base)) return []
  const out = new Set<string>()
  out.add(base.replace(/［[^］]*］/g, '').trim())
  out.add(base.replace(/[［］]/g, '').trim())
  out.delete('')
  return [...out]
}

function forms(s: string): string[] {
  const out = new Set<string>()
  for (const v of surfaceVariants(s)) {
    out.add(v)
    for (const d of deconjugate(v)) out.add(d)
  }
  return [...out]
}

export function buildIndex(rows: LexRow[]): Map<string, LexRow> {
  const idx = new Map<string, LexRow>()
  // easiest JLPT level wins a key; Beyond (0) only fills gaps
  const rank = (r: LexRow) => (r.level === 0 ? -1 : r.level)
  for (const r of rows) {
    const key = `${r.kanji}|${r.kana}`
    const prev = idx.get(key)
    if (!prev || rank(r) > rank(prev)) idx.set(key, r)
  }
  return idx
}

export function matchWord(idx: Map<string, LexRow>, kanji: string, kana: string): LexRow | null {
  const ks = forms(kanji)
  const rs = forms(kana)
  for (const k of ks) for (const r of rs) {
    const hit = idx.get(`${k}|${r}`)
    if (hit) return hit
  }
  return null
}
