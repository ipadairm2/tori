import type { Bilingual } from './types'

/**
 * The app's language: interface text, dictionary meanings, search and parser
 * translations. Read once per page load; switching reloads, so module-level
 * strings and the loaders' caches can never mix languages.
 */
export type Gloss = 'en' | 'vi'

const KEY = 'nihongo-mono:gloss'

function read(): Gloss {
  try {
    return localStorage.getItem(KEY) === 'vi' ? 'vi' : 'en'
  } catch {
    return 'en'
  }
}

const current = read()

export function getGloss(): Gloss {
  return current
}

export const useGloss = getGloss

export function setGloss(g: Gloss): void {
  if (g === current) return
  try {
    localStorage.setItem(KEY, g)
  } catch {
    return // storage blocked: the choice could not survive the reload
  }
  location.reload()
}

/** Interface strings: L('Home', 'Trang chủ'). Safe anywhere, module level included. */
export function L<T>(en: T, vi: T): T {
  return current === 'vi' ? vi : en
}

/** Pick the active language, falling back to the other one when it's empty. */
export function pick(text: Bilingual | undefined | null, g: Gloss): string {
  if (!text) return ''
  return text[g] || text[g === 'en' ? 'vi' : 'en'] || ''
}

/** Hook form: const t = useT(); t(entry.meaning) */
export function useT(): (text: Bilingual | undefined | null) => string {
  return (text) => pick(text, current)
}
