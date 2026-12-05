import { conjugate } from '@/lib/conjugation/conjugate'
import type { ConjugatedForm } from '@/lib/conjugation/types'
import {
  findGrammar,
  findKanjiChars,
  findKanjiWords,
  findVerb,
  findVocab,
} from '@/lib/data/loader'
import type {
  GrammarEntry,
  KanjiEntry,
  KanjiWordRow,
  VerbEntry,
  VocabEntry,
} from '@/lib/data/types'
import { getGloss } from '@/lib/tori/gloss'
import { loadChapter, loadCourseIndex, loadGrammarIndex } from '@/lib/tori/loader'
import type { ChapterMeta, GrammarIndexEntry, GrammarPoint } from '@/lib/tori/types'

/**
 * Hover previews only activate on devices with a true fine hover pointer
 * (desktop mouse / trackpad). Touch devices return false so taps are never
 * hijacked or left with stuck popovers.
 */
export function supportsHoverPreview(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  )
}

export type PreviewTarget =
  | { kind: 'kanji'; char: string; prefill?: KanjiEntry }
  | { kind: 'verb'; id: string; prefill?: VerbEntry }
  | { kind: 'vocab'; id: string; prefill?: VocabEntry }
  | { kind: 'grammar'; slug: string; prefill?: GrammarEntry }
  | { kind: 'course-grammar'; id: string }
  | { kind: 'chapter'; chapter: number; prefill?: ChapterMeta }
  | {
      kind: 'section'
      title: string
      badge?: string
      summary: string
      highlights: string[]
      hint?: string
    }

export interface VerbPreviewForms {
  polite: ConjugatedForm | null
  te: ConjugatedForm | null
  negative: ConjugatedForm | null
}

export type ResolvedPreview =
  | { kind: 'kanji'; entry: KanjiEntry; sampleWords: KanjiWordRow[] }
  | { kind: 'verb'; entry: VerbEntry; forms: VerbPreviewForms }
  | { kind: 'vocab'; entry: VocabEntry }
  | { kind: 'grammar'; entry: GrammarEntry }
  | { kind: 'course-grammar'; id: string; entry: GrammarIndexEntry; point?: GrammarPoint }
  | { kind: 'chapter'; meta: ChapterMeta }
  | {
      kind: 'section'
      title: string
      badge?: string
      summary: string
      highlights: string[]
      hint?: string
    }

const previewCache = new Map<string, ResolvedPreview>()

export function computeVerbForms(entry: VerbEntry): VerbPreviewForms {
  return {
    polite: conjugate(entry, 'non-past-polite'),
    te: conjugate(entry, 'te'),
    negative: conjugate(entry, 'negative'),
  }
}

export function previewTargetKey(target: PreviewTarget): string {
  switch (target.kind) {
    case 'kanji':
      return `kanji:${target.char}`
    case 'verb':
      return `verb:${target.id}`
    case 'vocab':
      return `vocab:${target.id}`
    case 'grammar':
      return `grammar:${target.slug}`
    case 'course-grammar':
      return `course-grammar:${target.id}`
    case 'chapter':
      return `chapter:${target.chapter}`
    case 'section':
      return `section:${target.title}`
  }
}

function cacheKey(target: PreviewTarget): string | null {
  if (target.kind === 'section') return null
  return `${getGloss()}:${previewTargetKey(target)}`
}

/** Synchronous cache lookup (never triggers network). */
export function getCachedPreview(target: PreviewTarget): ResolvedPreview | null {
  const key = cacheKey(target)
  if (!key) return null
  return previewCache.get(key) ?? null
}

/**
 * Synchronous initial preview for zero-flash open when data is already cached
 * or passed via `prefill` (or for `section` cards). Kanji prefill returns with
 * `sampleWords: []` and hydrates sample words via `resolvePreview()`.
 */
export function getInitialPreview(target: PreviewTarget): ResolvedPreview | null {
  if (target.kind === 'section') {
    return {
      kind: 'section',
      title: target.title,
      badge: target.badge,
      summary: target.summary,
      highlights: target.highlights,
      hint: target.hint,
    }
  }
  const cached = getCachedPreview(target)
  if (cached) return cached

  switch (target.kind) {
    case 'kanji':
      return target.prefill ? { kind: 'kanji', entry: target.prefill, sampleWords: [] } : null
    case 'verb':
      return target.prefill
        ? { kind: 'verb', entry: target.prefill, forms: computeVerbForms(target.prefill) }
        : null
    case 'vocab':
      return target.prefill ? { kind: 'vocab', entry: target.prefill } : null
    case 'grammar':
      return target.prefill ? { kind: 'grammar', entry: target.prefill } : null
    case 'chapter':
      return target.prefill ? { kind: 'chapter', meta: target.prefill } : null
    case 'course-grammar':
      return null
  }
}

export function clearPreviewCache(): void {
  previewCache.clear()
}

/**
 * Resolves full hover-preview data on demand. Never call eagerly before a
 * HoverCard actually opens.
 */
export async function resolvePreview(target: PreviewTarget): Promise<ResolvedPreview | null> {
  if (target.kind === 'section') {
    return {
      kind: 'section',
      title: target.title,
      badge: target.badge,
      summary: target.summary,
      highlights: target.highlights,
      hint: target.hint,
    }
  }

  const key = cacheKey(target)
  if (key) {
    const cached = previewCache.get(key)
    if (cached) return cached
  }

  try {
    let resolved: ResolvedPreview | null = null

    switch (target.kind) {
      case 'kanji': {
        const [entry, words] = await Promise.all([
          target.prefill
            ? Promise.resolve(target.prefill)
            : findKanjiChars([target.char]).then((m) => m[target.char]),
          findKanjiWords(target.char).catch((): KanjiWordRow[] => []),
        ])
        if (entry) {
          resolved = { kind: 'kanji', entry, sampleWords: words.slice(0, 3) }
        }
        break
      }
      case 'verb': {
        const entry = target.prefill ?? (await findVerb(target.id))
        if (entry) {
          resolved = { kind: 'verb', entry, forms: computeVerbForms(entry) }
        }
        break
      }
      case 'vocab': {
        const entry = target.prefill ?? (await findVocab(target.id))
        if (entry) {
          resolved = { kind: 'vocab', entry }
        }
        break
      }
      case 'grammar': {
        const entry = target.prefill ?? (await findGrammar(target.slug))
        if (entry) {
          resolved = { kind: 'grammar', entry }
        }
        break
      }
      case 'course-grammar': {
        const index = await loadGrammarIndex()
        const entry = index[target.id]
        if (entry) {
          let point: GrammarPoint | undefined
          try {
            const shard = await loadChapter(entry.ch)
            point = shard.grammar.find((g) => g.id === target.id)
          } catch {
            // Fall back to GrammarIndexEntry alone when chapter shard misses/fails
          }
          resolved = { kind: 'course-grammar', id: target.id, entry, point }
        }
        break
      }
      case 'chapter': {
        const meta =
          target.prefill ??
          (await loadCourseIndex()).chapters.find((c) => c.chapter === target.chapter)
        if (meta) {
          resolved = { kind: 'chapter', meta }
        }
        break
      }
    }

    if (resolved && key) {
      previewCache.set(key, resolved)
    }
    return resolved
  } catch {
    return null
  }
}
