import type { VocabEntry } from '@/lib/data/types'
import type { VocabQuizConfig } from '@/lib/quiz/vocab-config'
import { answerGloss, generateVocabSession } from '@/lib/quiz/vocab-engine'
import { getGloss, type Gloss } from '@/lib/tori/gloss'
import { wordGloss } from '@/components/verbs/word-gloss'

/** Deduplicate options in the active language; retain original rows for live language changes. */
export function generateLocalizedVocabSession(
  config: VocabQuizConfig,
  vocab: VocabEntry[],
  verbs: VocabEntry[],
  seen: (id: string) => number,
  language: Gloss = getGloss(),
) {
  const originals = new Map<VocabEntry, VocabEntry>()
  const localize = (word: VocabEntry) => {
    const gloss = wordGloss(word, language, true)
    const translated = { ...word, gloss: gloss ? [gloss] : [] }
    originals.set(translated, word)
    return translated
  }
  const original = (word: VocabEntry) => originals.get(word)!
  return generateVocabSession(config, vocab.map(localize), verbs.map(localize), seen).map((q) => ({
    ...q,
    word: original(q.word),
    choiceWords: q.choiceWords?.map(original),
    choices: q.choiceWords?.map((word) => answerGloss(original(word))),
    wordChoices: q.wordChoices?.map(original),
  }))
}
