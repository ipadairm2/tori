/**
 * Vietnamese mode: the overlays written by scripts/pack-tori.ts (public/data/tori/vi)
 * replace the English meanings on rows as they load, so tables, search, quizzes and
 * the parser need no language checks of their own. English mode fetches none of it.
 */
import { getGloss } from '@/lib/tori/gloss'
import { fetchJsonGz } from './fetch-gz'
import type { GrammarEntry, KanjiEntry, WordBase } from './types'

export interface ViWords {
  /** word id → one Vietnamese meaning per sense */
  words: Record<string, string[]>
  /** Japanese example sentence → Vietnamese */
  examples: Record<string, string>
}

export interface ViGrammar {
  meaning: string
  summary: string
  structure: string[]
  pitfalls: string[]
  examples: string[]
  notes?: Record<string, string>
  levelNote?: string
}

const cache = new Map<string, Promise<unknown>>()

/** A missing or failed overlay leaves the English in place — never an error. */
export function loadVi<T>(path: string): Promise<T | null> {
  if (getGloss() !== 'vi') return Promise.resolve(null)
  let p = cache.get(path) as Promise<T | null> | undefined
  if (!p) {
    p = fetchJsonGz<T>(`tori/vi/${path}`).catch(() => {
      cache.delete(path)
      return null
    })
    cache.set(path, p)
  }
  return p
}

export function applyViWords<T extends WordBase>(rows: T[], vi: ViWords | null, mode = getGloss()): T[] {
  if (mode !== 'vi') return rows
  for (const r of rows) {
    const senses = vi?.words[r.id]
    if (senses && senses.length === r.senses?.length) {
      r.senses = r.senses.map((s, i) => ({ ...s, gloss: [senses[i]], glossEn: s.gloss }))
    }
    // course meanings join by dictionary id, which a noun shares with its する verb:
    // "bài văn" (an essay) is not what 作文する means
    if (senses && r.kana !== 'する' && (r as { class?: string }).class?.startsWith('vs')) delete r.vi
    // otherwise a teacher-written meaning (r.vi) outranks the translated senses
    const next = r.vi ? [r.vi] : senses?.slice(0, r.gloss.length)
    if (next?.length) r.gloss = next
    if (vi) {
      for (const ex of [...(r.examples ?? []), ...(r.senses ?? []).flatMap((s) => s.examples)])
        ex.vi ??= vi.examples[ex.ja]
    }
  }
  return rows
}

export function applyViKanji(
  map: Record<string, KanjiEntry>,
  vi: Record<string, string> | null,
  mode = getGloss(),
): Record<string, KanjiEntry> {
  if (mode !== 'vi') return map
  for (const [char, k] of Object.entries(map)) {
    k.vi ??= vi?.[char]
    if (k.vi && !k.meaningsEn) {
      k.meaningsEn = k.meanings
      k.meanings = [k.vi]
    }
  }
  return map
}

export function applyViGrammar(
  entries: GrammarEntry[],
  vi: Record<string, ViGrammar> | null,
): GrammarEntry[] {
  if (!vi) return entries
  for (const g of entries) {
    const t = vi[g.slug]
    if (!t) continue
    g.meaning = t.meaning
    g.summary = t.summary
    if (t.structure.length === g.structure.length) g.structure = t.structure
    if (t.pitfalls.length === g.pitfalls.length) g.pitfalls = t.pitfalls
    if (t.levelNote) g.levelNote = t.levelNote
    g.examples.forEach((ex, i) => {
      ex.vi ??= t.examples[i]
    })
    for (const rel of [...g.synonyms, ...g.antonyms, ...g.related]) {
      if (rel.note && t.notes?.[rel.slug]) rel.note = t.notes[rel.slug]
    }
  }
  return entries
}
