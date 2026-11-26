/**
 * Tori lexicon: the Kotodori course content folded into mono's word and
 * kanji rows, so every page (dictionary, detail, quiz, parser, course) reads
 * one row shape. Written by scripts/pack-tori.ts; applied by loader.ts.
 */
import type { ToriLexicon } from '@/lib/tori/types'
import { fetchJsonGz } from './fetch-gz'
import type { KanjiEntry, WordBase } from './types'

const EMPTY: ToriLexicon = { words: {}, kanji: {}, grammar: {} }
let cache: Promise<ToriLexicon> | null = null

/** Never rejects: without the lexicon the app still works, just without Tori fields. */
export function loadLexicon(): Promise<ToriLexicon> {
  cache ??= fetchJsonGz<ToriLexicon>('tori/lexicon.json.gz').catch(() => {
    cache = null // retry on the next load
    return EMPTY
  })
  return cache
}

/** Tori-only words (Minna phrases mono's dictionary lacks) use ids 9xxxxxx — outside JMdict's range. */
export const isToriWordId = (id: string) => /^9\d{6}$/.test(id)

export function applyWords<T extends WordBase>(rows: T[], lex: ToriLexicon): T[] {
  for (const r of rows) Object.assign(r, lex.words[r.id])
  return rows
}

export function applyKanji(map: Record<string, KanjiEntry>, lex: ToriLexicon): Record<string, KanjiEntry> {
  for (const [c, k] of Object.entries(map)) Object.assign(k, lex.kanji[c])
  return map
}
