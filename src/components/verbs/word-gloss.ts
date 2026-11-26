import { useGloss, type Gloss } from '@/lib/tori/gloss'
import type { WordBase } from '@/lib/data/types'

export function wordGloss(word: Pick<WordBase, 'vi' | 'gloss'>, language: Gloss, first = false): string {
  return language === 'vi' && word.vi ? word.vi : first ? word.gloss[0] ?? '' : word.gloss.join('; ')
}

/** An example's translation: Vietnamese when chosen and available, else English. */
export function useExampleGloss() {
  const language = useGloss()
  return (ex: { en: string; vi?: string }) => (language === 'vi' && ex.vi ? ex.vi : ex.en)
}

export function useWordGloss() {
  const language = useGloss()
  return (word: Pick<WordBase, 'vi' | 'gloss'>, first = false) => wordGloss(word, language, first)
}
