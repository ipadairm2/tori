import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  GrammarEntry,
  KanjiEntry,
  KanjiWordRow,
  VerbEntry,
  VocabEntry,
} from '@/lib/data/types'
import type { Gloss } from '@/lib/tori/gloss'
import type { ChapterMeta, ChapterShard, CourseIndex, GrammarIndex } from '@/lib/tori/types'

let mockGloss: Gloss = 'en'

const mocks = {
  findKanjiChars: vi.fn(),
  findKanjiWords: vi.fn(),
  findVerb: vi.fn(),
  findVocab: vi.fn(),
  findGrammar: vi.fn(),
  loadGrammarIndex: vi.fn(),
  loadChapter: vi.fn(),
  loadCourseIndex: vi.fn(),
}

vi.mock('@/lib/tori/gloss', () => ({
  getGloss: () => mockGloss,
  useGloss: () => mockGloss,
}))

vi.mock('@/lib/data/loader', () => ({
  findKanjiChars: (...args: unknown[]) => mocks.findKanjiChars(...args),
  findKanjiWords: (...args: unknown[]) => mocks.findKanjiWords(...args),
  findVerb: (...args: unknown[]) => mocks.findVerb(...args),
  findVocab: (...args: unknown[]) => mocks.findVocab(...args),
  findGrammar: (...args: unknown[]) => mocks.findGrammar(...args),
}))

vi.mock('@/lib/tori/loader', () => ({
  loadGrammarIndex: (...args: unknown[]) => mocks.loadGrammarIndex(...args),
  loadChapter: (...args: unknown[]) => mocks.loadChapter(...args),
  loadCourseIndex: (...args: unknown[]) => mocks.loadCourseIndex(...args),
}))

const {
  clearPreviewCache,
  computeVerbForms,
  getCachedPreview,
  getInitialPreview,
  resolvePreview,
  supportsHoverPreview,
} = await import('./resolve')

const sampleVerb: VerbEntry = {
  id: '1358280',
  kanji: '食べる',
  kana: 'たべる',
  romaji: 'taberu',
  furigana: [{ t: '食', r: 'た' }, { t: 'べる' }],
  gloss: ['to eat'],
  jlpt: 5,
  common: true,
  examples: [{ ja: 'ご飯を食べる。', en: 'I eat rice.', vi: 'Tôi ăn cơm.' }],
  senses: [{ gloss: ['to eat'], examples: [] }],
  kanjiChars: ['食'],
  class: 'v1',
  transitivity: 'vt',
}

const sampleGodanVerb: VerbEntry = {
  ...sampleVerb,
  id: '1578850',
  kanji: '行く',
  kana: 'いく',
  romaji: 'iku',
  furigana: [{ t: '行', r: 'い' }, { t: 'く' }],
  gloss: ['to go'],
  class: 'v5k-s',
  transitivity: 'vi',
}

const sampleVocab: VocabEntry = {
  id: '1399900',
  kanji: '大切',
  kana: 'たいせつ',
  romaji: 'taisetsu',
  furigana: [{ t: '大切', r: 'たいせつ' }],
  gloss: ['important', 'precious'],
  jlpt: 5,
  common: true,
  examples: [],
  senses: [{ gloss: ['important', 'precious'], examples: [] }],
  kanjiChars: ['大', '切'],
  pos: 'adj-na',
  vi: 'quan trọng',
}

const sampleKanji: KanjiEntry = {
  char: '水',
  meanings: ['water'],
  on: ['スイ'],
  kun: ['みず'],
  strokes: 4,
  jlpt: 5,
  grade: 1,
  freq: 223,
  hv: 'THỦY',
  vi: 'nước',
}

const sampleGrammar: GrammarEntry = {
  slug: 'naide',
  title: '〜ないで',
  kana: 'ないで',
  romaji: 'naide',
  meaning: 'without doing',
  jlpt: 5,
  summary: 'Expresses doing something without doing an accompanying action.',
  structure: ['Verb［ない form］＋ で'],
  pitfalls: ['Do not confuse with なくて which expresses cause.'],
  examples: [{ ja: '朝ご飯を食べないで出かけた。', en: 'I went out without eating breakfast.' }],
  synonyms: [],
  antonyms: [],
  related: [],
  sources: ['bunpro'],
}

const sampleKanjiWords: KanjiWordRow[] = [
  ['1', 0, 5, 'みず', 'water', [{ t: '水', r: 'みず' }]],
  ['2', 0, 5, 'すいようび', 'Wednesday', [{ t: '水曜日', r: 'すいようび' }]],
  ['3', 0, 4, 'すいえい', 'swimming', [{ t: '水泳', r: 'すいえい' }]],
  ['4', 0, 3, 'すいどう', 'water supply', [{ t: '水道', r: 'すいどう' }]],
]

describe('preview/resolve', () => {
  beforeEach(() => {
    mockGloss = 'en'
    clearPreviewCache()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('supportsHoverPreview returns false without window and reflects matchMedia', () => {
    expect(supportsHoverPreview()).toBe(false)

    vi.stubGlobal('window', {
      matchMedia: (q: string) => ({ matches: q === '(hover: hover) and (pointer: fine)' }),
    })
    expect(supportsHoverPreview()).toBe(true)

    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
    })
    expect(supportsHoverPreview()).toBe(false)
  })

  it('resolves section targets immediately with zero network fetches', async () => {
    const target = {
      kind: 'section' as const,
      title: 'JLPT N4 Cram',
      badge: 'N4',
      summary: 'One-day exam-eve review.',
      highlights: ['166 N4 kanji', '189 grammar points'],
      hint: 'Click to start cramming',
    }
    const sync = getInitialPreview(target)
    const asyncResult = await resolvePreview(target)
    expect(sync).toEqual(target)
    expect(asyncResult).toEqual(target)
    expect(mocks.findKanjiChars).not.toHaveBeenCalled()
    expect(mocks.findVerb).not.toHaveBeenCalled()
    expect(mocks.loadCourseIndex).not.toHaveBeenCalled()
  })

  it('computes accurate 3-form verb conjugation snapshots', async () => {
    const formsV1 = computeVerbForms(sampleVerb)
    expect(formsV1.polite).toEqual({ kanji: '食べます', kana: 'たべます' })
    expect(formsV1.te).toEqual({ kanji: '食べて', kana: 'たべて' })
    expect(formsV1.negative).toEqual({ kanji: '食べない', kana: 'たべない' })

    const formsIku = computeVerbForms(sampleGodanVerb)
    expect(formsIku.polite).toEqual({ kanji: '行きます', kana: 'いきます' })
    expect(formsIku.te).toEqual({ kanji: '行って', kana: 'いって' })
    expect(formsIku.negative).toEqual({ kanji: '行かない', kana: 'いかない' })

    const resolved = await resolvePreview({
      kind: 'verb',
      id: sampleVerb.id,
      prefill: sampleVerb,
    })
    expect(resolved?.kind).toBe('verb')
    if (resolved?.kind === 'verb') {
      expect(resolved.forms.polite?.kanji).toBe('食べます')
      expect(resolved.forms.te?.kanji).toBe('食べて')
      expect(resolved.forms.negative?.kanji).toBe('食べない')
    }
    expect(mocks.findVerb).not.toHaveBeenCalled()
  })

  it('resolves kanji prefill immediately and hydrates up to 3 sample words', async () => {
    mocks.findKanjiWords.mockResolvedValueOnce(sampleKanjiWords)

    const target = { kind: 'kanji' as const, char: '水', prefill: sampleKanji }
    const initial = getInitialPreview(target)
    expect(initial).toEqual({ kind: 'kanji', entry: sampleKanji, sampleWords: [] })

    const resolved = await resolvePreview(target)
    expect(resolved?.kind).toBe('kanji')
    if (resolved?.kind === 'kanji') {
      expect(resolved.entry.char).toBe('水')
      expect(resolved.sampleWords).toHaveLength(3)
      expect(resolved.sampleWords[0][0]).toBe('1')
      expect(resolved.sampleWords[2][0]).toBe('3')
    }
    expect(mocks.findKanjiChars).not.toHaveBeenCalled()
    expect(mocks.findKanjiWords).toHaveBeenCalledTimes(1)
  })

  it('degrades gracefully when findKanjiWords fails', async () => {
    mocks.findKanjiWords.mockRejectedValueOnce(new Error('offline'))
    const resolved = await resolvePreview({ kind: 'kanji', char: '水', prefill: sampleKanji })
    expect(resolved).toEqual({ kind: 'kanji', entry: sampleKanji, sampleWords: [] })
  })

  it('resolves vocab and grammar prefill without network and caches by gloss + kind + id', async () => {
    const vocabTarget = { kind: 'vocab' as const, id: sampleVocab.id, prefill: sampleVocab }
    const grammarTarget = { kind: 'grammar' as const, slug: sampleGrammar.slug, prefill: sampleGrammar }

    const v = await resolvePreview(vocabTarget)
    const g = await resolvePreview(grammarTarget)
    expect(v).toEqual({ kind: 'vocab', entry: sampleVocab })
    expect(g).toEqual({ kind: 'grammar', entry: sampleGrammar })
    expect(mocks.findVocab).not.toHaveBeenCalled()
    expect(mocks.findGrammar).not.toHaveBeenCalled()

    // Now test cache hit without prefill in EN mode
    const cachedV = await resolvePreview({ kind: 'vocab', id: sampleVocab.id })
    expect(cachedV).toEqual({ kind: 'vocab', entry: sampleVocab })
    expect(mocks.findVocab).not.toHaveBeenCalled()
    expect(getCachedPreview({ kind: 'vocab', id: sampleVocab.id })).toEqual({
      kind: 'vocab',
      entry: sampleVocab,
    })

    // Switching gloss invalidates / isolates cache key
    mockGloss = 'vi'
    expect(getCachedPreview({ kind: 'vocab', id: sampleVocab.id })).toBeNull()
    const viVocab = { ...sampleVocab, gloss: ['quan trọng'] }
    mocks.findVocab.mockResolvedValueOnce(viVocab)
    const resolvedVi = await resolvePreview({ kind: 'vocab', id: sampleVocab.id })
    expect(mocks.findVocab).toHaveBeenCalledTimes(1)
    expect(resolvedVi).toEqual({ kind: 'vocab', entry: viVocab })
  })

  it('resolves course-grammar with chapter shard and falls back cleanly on shard miss', async () => {
    const index: GrammarIndex = {
      g_001: {
        ch: 1,
        level: 'N5',
        num: '1',
        pattern: 'N1 は N2 です',
        meaning: { en: 'N1 is N2', vi: 'N1 là N2' },
      },
      g_002: {
        ch: 2,
        level: 'N5',
        num: '2',
        pattern: 'これ / それ / あれ',
        meaning: { en: 'this / that / that over there', vi: 'cái này / cái đó / cái kia' },
      },
    }
    const shard = {
      chapter: 1,
      level: 'N5',
      vocab: [],
      grammar: [
        {
          id: 'g_001',
          num: '1',
          pattern: 'N1 は N2 です',
          meaning: { en: 'N1 is N2', vi: 'N1 là N2' },
          category: 'basic',
          jlptLevel: 'N5',
          chapter: 1,
          order: 1,
          explanation: { en: 'Basic copula.', vi: 'Câu khẳng định cơ bản.' },
          nuances: [],
          examples: [{ ja: '私は学生です。', kana: 'わたしはがくせいです。', en: 'I am a student.', vi: 'Tôi là sinh viên.' }],
          relatedGrammar: [],
          tags: [],
          requiredVerbForm: [],
        },
      ],
      kanji: [],
      reading: { pages: null, passages: {}, contexts: {}, guides: [], practice: [], breakdowns: [] },
    } satisfies ChapterShard

    mocks.loadGrammarIndex.mockResolvedValue(index)
    mocks.loadChapter.mockResolvedValueOnce(shard)

    const r1 = await resolvePreview({ kind: 'course-grammar', id: 'g_001' })
    expect(r1?.kind).toBe('course-grammar')
    if (r1?.kind === 'course-grammar') {
      expect(r1.entry.pattern).toBe('N1 は N2 です')
      expect(r1.point?.id).toBe('g_001')
    }

    // Shard fetch failure gracefully returns index entry only
    mocks.loadChapter.mockRejectedValueOnce(new Error('network'))
    const r2 = await resolvePreview({ kind: 'course-grammar', id: 'g_002' })
    expect(r2?.kind).toBe('course-grammar')
    if (r2?.kind === 'course-grammar') {
      expect(r2.entry.ch).toBe(2)
      expect(r2.point).toBeUndefined()
    }
  })

  it('resolves course chapters via loadCourseIndex', async () => {
    const chMeta: ChapterMeta = {
      chapter: 15,
      level: 'N4',
      counts: { vocab: 42, grammar: 6, kanji: 10, reading: 3 },
      preview: ['〜てもいいです', '〜てはいけません'],
    }
    const courseIndex: CourseIndex = {
      chapters: [chMeta],
      grammarCategories: { N5: { categories: [] }, N4: { categories: [] } },
    }
    mocks.loadCourseIndex.mockResolvedValueOnce(courseIndex)

    const resolved = await resolvePreview({ kind: 'chapter', chapter: 15 })
    expect(resolved).toEqual({ kind: 'chapter', meta: chMeta })
    expect(mocks.loadCourseIndex).toHaveBeenCalledTimes(1)

    // Cached on second call
    const cached = await resolvePreview({ kind: 'chapter', chapter: 15 })
    expect(cached).toEqual({ kind: 'chapter', meta: chMeta })
    expect(mocks.loadCourseIndex).toHaveBeenCalledTimes(1)
  })
})
