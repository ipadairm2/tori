import { findVerb, findVocab } from '@/lib/data/loader'
import { loadLexicon } from '@/lib/data/lexicon'
import type { VerbEntry, VocabEntry } from '@/lib/data/types'
import { loadChapter } from '@/lib/tori/loader'
import { verbQuizWords } from '@/lib/quiz/vocab-engine'

export async function loadCourseWords(chapters: number[], kind?: 'verbs' | 'vocab') {
  const [shards, lexicon] = await Promise.all([Promise.all(chapters.map(loadChapter)), loadLexicon()])
  const refs = new Map(shards.flatMap((s) => s.vocab.flatMap((w) => {
    if (!w.ref || (kind && w.ref.kind !== kind)) return []
    // Repeated course words can belong to an earlier chapter; skip their shards up front.
    const chapter = lexicon.words[w.ref.id]?.ch
    if (chapter && !chapters.includes(chapter)) return []
    return [[w.ref.kind + ':' + w.ref.id, w.ref] as const]
  })))
  const verbs: VerbEntry[] = []
  const vocab: VocabEntry[] = []
  await Promise.all([...refs.values()].map(async (ref) => {
    if (ref.kind === 'verbs') {
      const row = await findVerb(ref.id)
      if (row?.ch && chapters.includes(row.ch)) verbs.push(row)
    } else {
      const row = await findVocab(ref.id)
      if (row?.ch && chapters.includes(row.ch)) vocab.push(row)
    }
  }))
  return { verbs, vocab }
}

/** The existing quiz shim predates course metadata; keep canonical ids and gloss fields. */
export function courseVerbQuizWords(verbs: VerbEntry[]): VocabEntry[] {
  return verbQuizWords(verbs).map((word, i) => ({
    ...word, vi: verbs[i].vi, ch: verbs[i].ch, minna: verbs[i].minna,
  }))
}
