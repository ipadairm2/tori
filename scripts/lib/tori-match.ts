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

// runs that need a reading: kanji and digits (kana, punctuation and latin are written as read)
const NEEDS_RUBY = /([々〆ヶ㐀-䶿一-鿿0-9０-９]+)/
const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/**
 * Furigana for a word without a dictionary alignment: the plain parts of the
 * written form anchor the reading, so each kanji run gets only its own ruby
 * (信号を右へ → 信号[しんごう]を右[みぎ]へ). If the reading doesn't follow the
 * written form (brackets differ, etc.) only the shared ends stay bare.
 * shortcut: one span per kanji run, so 新大阪 gets a single reading — fine for N5/N4.
 */
export function alignFurigana(kanji: string, kana: string): { t: string; r?: string }[] {
  if (kanji === kana) return [{ t: kana }]
  // two spellings sharing one reading (探します、捜します): align each against it
  const alts = kanji.split('、')
  if (alts.length > 1 && !kana.includes('、') && alts.every((s) => s.at(-1) === kana.at(-1)))
    return alts.flatMap((s, i) => [...(i ? [{ t: '、' }] : []), ...alignFurigana(s, kana)])
  // split with a capture group: odd indexes are the runs that need ruby
  const parts = kanji.split(NEEDS_RUBY)
  const pattern = parts.map((p, i) => (i % 2 ? '(.+?)' : `(${toHira(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`))
  const m = toHira(kana).match(new RegExp(`^${pattern.join('')}$`))
  if (m) {
    let at = 0
    return parts.flatMap((t, i) => {
      const reading = kana.slice(at, (at += m[i + 1].length))
      if (!t) return []
      return [i % 2 && reading !== t ? { t, r: reading } : { t }]
    })
  }
  let a = 0
  while (a < kanji.length && a < kana.length && kanji[a] === kana[a]) a++
  let z = 0
  while (z < kanji.length - a && z < kana.length - a && kanji[kanji.length - 1 - z] === kana[kana.length - 1 - z]) z++
  const mid = kanji.slice(a, kanji.length - z)
  const midKana = kana.slice(a, kana.length - z)
  if (!mid || !midKana) return [{ t: kanji }]
  return [
    ...(a ? [{ t: kanji.slice(0, a) }] : []),
    { t: mid, r: midKana },
    ...(z ? [{ t: kanji.slice(kanji.length - z) }] : []),
  ]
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
