import { LANG, LANG_KEY, type Lang } from '../lang'
import type { Bilingual } from './types'

/**
 * The app's language as it applies to content: dictionary meanings, search,
 * parser translations and the bilingual course data. Switching reloads, so
 * module-level strings and the loaders' caches can never mix languages.
 */
export type Gloss = Lang

export function getGloss(): Gloss {
  return LANG
}

export const useGloss = getGloss

export function setGloss(g: Gloss): void {
  if (g === LANG) return
  try {
    localStorage.setItem(LANG_KEY, g)
  } catch {
    return // storage blocked: the choice could not survive the reload
  }
  location.reload()
}

/** Pick the active language, falling back to the other one when it's empty. */
export function pick(text: Bilingual | undefined | null, g: Gloss): string {
  if (!text) return ''
  return text[g] || text[g === 'en' ? 'vi' : 'en'] || ''
}

/** Hook form: const t = useT(); t(entry.meaning) */
export function useT(): (text: Bilingual | undefined | null) => string {
  return (text) => pick(text, LANG)
}
