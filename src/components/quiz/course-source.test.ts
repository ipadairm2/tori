import { describe, expect, it, vi } from 'vitest'
import { findVerb, findVocab } from '@/lib/data/loader'
import type { VerbEntry, VocabEntry } from '@/lib/data/types'
import { loadChapter } from '@/lib/tori/loader'
import { courseVerbQuizWords, loadCourseWords } from './course-source'
import { parseChapters } from './chapters'

vi.mock('@/lib/data/loader', () => ({ findVerb: vi.fn(), findVocab: vi.fn() }))
vi.mock('@/lib/data/lexicon', () => ({ loadLexicon: async () => ({ words: { v: { ch: 2 }, w: { ch: 2 }, earlier: { ch: 1 } } }) }))
vi.mock('@/lib/tori/loader', () => ({ loadChapter: vi.fn() }))

describe('course quiz source', () => {
  it('normalizes single numeric URL params, deduplicates CSV, and rejects invalid chapters', () => {
    expect(parseChapters(3)).toEqual([3])
    expect(parseChapters('1,33,1,0,34,no,2.5,1e1')).toEqual([1, 33])
    expect(parseChapters(undefined)).toEqual([])
  })

  it('resolves canonical refs once and filters by first chapter instead of JLPT level', async () => {
    vi.mocked(loadChapter).mockResolvedValue({ vocab: [
      { ref: { kind: 'verbs', id: 'v' } }, { ref: { kind: 'verbs', id: 'v' } },
      { ref: { kind: 'vocab', id: 'w' } }, { ref: { kind: 'vocab', id: 'earlier' } },
    ] } as Awaited<ReturnType<typeof loadChapter>>)
    const verb = { id: 'v', ch: 2, jlpt: 1, vi: 'học', minna: 3 } as VerbEntry
    const vocab = { id: 'w', ch: 2, jlpt: 0 } as VocabEntry
    vi.mocked(findVerb).mockResolvedValue(verb)
    vi.mocked(findVocab).mockImplementation(async (id) => id === 'w' ? vocab : { id, ch: 1 } as VocabEntry)
    expect(await loadCourseWords([2])).toEqual({ verbs: [verb], vocab: [vocab] })
    expect(findVerb).toHaveBeenCalledTimes(1)
    expect(findVocab).toHaveBeenCalledTimes(1)
    expect(courseVerbQuizWords([verb])[0]).toMatchObject({ id: 'v', vi: 'học', ch: 2, minna: 3 })
  })
})
