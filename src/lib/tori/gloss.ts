import { useSyncExternalStore } from 'react'
import type { Bilingual } from './types'

/**
 * Gloss language for the Kotodori course content, which is authored in both
 * English and Vietnamese. App chrome stays English (mono's UI).
 */
export type Gloss = 'en' | 'vi'

const KEY = 'nihongo-mono:gloss'
const listeners = new Set<() => void>()

export function getGloss(): Gloss {
  try {
    return localStorage.getItem(KEY) === 'vi' ? 'vi' : 'en'
  } catch {
    return 'en'
  }
}

export function setGloss(g: Gloss): void {
  try {
    localStorage.setItem(KEY, g)
  } catch {
    /* private mode: in-memory only for this page */
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => e.key === KEY && l()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

export function useGloss(): Gloss {
  return useSyncExternalStore(subscribe, getGloss, () => 'en')
}

/** Pick the active language, falling back to the other one when it's empty. */
export function pick(text: Bilingual | undefined | null, g: Gloss): string {
  if (!text) return ''
  return text[g] || text[g === 'en' ? 'vi' : 'en'] || ''
}

/** Hook form: const t = useT(); t(entry.meaning) */
export function useT(): (text: Bilingual | undefined | null) => string {
  const g = useGloss()
  return (text) => pick(text, g)
}
