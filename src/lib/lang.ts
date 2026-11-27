/**
 * The app language, read once per page load (src/lib/tori/gloss.ts switches it
 * and reloads). No DOM types here: the build scripts import src/lib/conjugation,
 * which labels its forms with L().
 */
export type Lang = 'en' | 'vi'

export const LANG_KEY = 'nihongo-mono:gloss'

function read(): Lang {
  try {
    const { localStorage } = globalThis as { localStorage?: { getItem(key: string): string | null } }
    return localStorage?.getItem(LANG_KEY) === 'vi' ? 'vi' : 'en'
  } catch {
    return 'en'
  }
}

export const LANG: Lang = read()

/** Interface strings: L('Home', 'Trang chủ'). Safe anywhere, module level included. */
export function L<T>(en: T, vi: T): T {
  return LANG === 'vi' ? vi : en
}
