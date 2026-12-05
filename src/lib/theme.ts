import { L } from '@/lib/lang'

export type Theme = 'light' | 'dark' | 'system'

/** Exact sRGB hex equivalents of `--background` (`oklch(0.975 0 0)` / `oklch(0.17 0 0)`). */
export const THEME_COLOR_LIGHT = '#f7f7f7'
export const THEME_COLOR_DARK = '#0f0f0f'

const STORAGE_KEY = 'nihongo-mono:theme'

export function getTheme(): Theme {
  const t = localStorage.getItem(STORAGE_KEY)
  // default follows the OS — 'light'/'dark' are explicit user picks
  return t === 'dark' || t === 'light' ? t : 'system'
}

export function applyTheme(theme: Theme): void {
  const dark =
    theme === 'dark' ||
    (theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .getElementById('theme-color-meta')
    ?.setAttribute('content', dark ? THEME_COLOR_DARK : THEME_COLOR_LIGHT)
}

export function setTheme(theme: Theme): void {
  localStorage.setItem(STORAGE_KEY, theme)
  applyTheme(theme)
}

/** 'sans' is the default (JetBrains Mono for text); 'system' is the original sans stack. */
export type FontChoice = 'serif' | 'sans' | 'system'
export type FontKind = 'text' | 'ja'

const FONT_KEYS: Record<FontKind, string> = {
  text: 'nihongo-mono:font-text',
  ja: 'nihongo-mono:font-ja',
}
const FONT_ATTRS: Record<FontKind, 'fontText' | 'fontJa'> = {
  text: 'fontText',
  ja: 'fontJa',
}

export function getFontPref(kind: FontKind): FontChoice {
  // a stored 'serif' or 'system' is an explicit user pick
  const v = localStorage.getItem(FONT_KEYS[kind])
  return v === 'serif' || v === 'system' ? v : 'sans'
}

export function setFontPref(kind: FontKind, choice: FontChoice): void {
  localStorage.setItem(FONT_KEYS[kind], choice)
  const el = document.documentElement
  if (choice !== 'sans') el.dataset[FONT_ATTRS[kind]] = choice
  else delete el.dataset[FONT_ATTRS[kind]]
}

/**
 * Font-size settings, all four-step with 'default' as the smallest — the
 * sizes only go up from the original design.
 * - 'global': the whole UI is rem-based, so this scales everything by
 *   bumping the root font-size.
 * - 'ja': Japanese text ([lang="ja"]) relative to the global size.
 * - 'furigana': ruby readings relative to their base text.
 * CSS steps live in styles/index.css; attributes are set pre-paint in
 * index.html so a reload never flashes the default size.
 */
export type FontSize = 'default' | 'large' | 'xlarge' | 'xxlarge'
export type FontSizeKind = 'global' | 'ja' | 'furigana'

export const FONT_SIZES: { value: FontSize; label: string }[] = [
  { value: 'default', label: L('Default', 'Mặc định') },
  { value: 'large', label: L('Large', 'Lớn') },
  { value: 'xlarge', label: L('Extra Large', 'Rất lớn') },
  { value: 'xxlarge', label: L('Largest', 'Lớn nhất') },
]

const SIZE_KEYS: Record<FontSizeKind, string> = {
  global: 'nihongo-mono:font-size',
  ja: 'nihongo-mono:font-ja-size',
  furigana: 'nihongo-mono:font-furigana-size',
}
const SIZE_ATTRS: Record<FontSizeKind, 'fontSize' | 'fontJaSize' | 'fontFuriganaSize'> = {
  global: 'fontSize',
  ja: 'fontJaSize',
  furigana: 'fontFuriganaSize',
}

export function getFontSizePref(kind: FontSizeKind): FontSize {
  const v = localStorage.getItem(SIZE_KEYS[kind])
  return v === 'large' || v === 'xlarge' || v === 'xxlarge' ? v : 'default'
}

export function setFontSizePref(kind: FontSizeKind, size: FontSize): void {
  localStorage.setItem(SIZE_KEYS[kind], size)
  // default = no attribute, like the font-family prefs
  if (size === 'default') delete document.documentElement.dataset[SIZE_ATTRS[kind]]
  else document.documentElement.dataset[SIZE_ATTRS[kind]] = size
}

/** Keep the UI in sync when the OS theme changes while in 'system' mode. */
export function watchSystemTheme(): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  const onChange = () => {
    if (getTheme() === 'system') applyTheme('system')
  }
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
