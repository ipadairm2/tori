import { POS_LABELS } from '@/components/vocab/PosBadge'
import type { VocabPos } from '@/lib/data/types'
import { parseVocabConfig as parseBaseConfig, serializeVocabConfig } from '@/lib/quiz/vocab-config'
import { parseChapters } from './chapters'

export const QUIZ_POS: VocabPos[] = (Object.keys(POS_LABELS) as VocabPos[]).filter((pos) => pos !== 'verb')

/** The legacy quiz parser only knows four word types; course phrases need the rest. */
export function parseVocabConfig(search: Record<string, unknown>) {
  const config = parseBaseConfig(search)
  const chapters = parseChapters(search.chapters)
  const pos = String(search.pos ?? '').split(',').filter((p): p is VocabPos => QUIZ_POS.includes(p as VocabPos))
  return { ...config, pos: pos.length ? [...new Set(pos)] : chapters.length ? QUIZ_POS : config.pos, chapters }
}

export function sanitizeVocabSearch(search: Record<string, unknown>) {
  const config = parseVocabConfig(search)
  return { ...serializeVocabConfig(config), chapters: config.chapters.join(',') || undefined }
}

export function loadLastVocabConfig() {
  try {
    const saved = localStorage.getItem('nihongo-mono:last-vocab-quiz-config')
    return parseVocabConfig(saved ? JSON.parse(saved) : {})
  } catch {
    return parseVocabConfig({})
  }
}
