import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GrammarEntry, KanjiEntry, VerbEntry, VocabEntry } from '@/lib/data/types'
import { computeVerbForms, type ResolvedPreview } from '@/lib/preview/resolve'
import type { Gloss } from '@/lib/tori/gloss'

let mockGloss: Gloss = 'en'

vi.mock('@/lib/tori/gloss', () => ({
  useGloss: () => mockGloss,
  getGloss: () => mockGloss,
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

const { EntityPreview, EntityPreviewBody } = await import('./EntityPreview')

const sampleKanji = (extra: Partial<KanjiEntry> = {}): KanjiEntry => ({
  char: '水',
  meanings: ['water', 'liquid'],
  on: ['スイ'],
  kun: ['みず'],
  strokes: 4,
  jlpt: 5,
  grade: 1,
  freq: 223,
  hv: 'THỦY',
  vi: 'nước',
  ...extra,
})

const sampleVerb: VerbEntry = {
  id: '1358280',
  kanji: '食べる',
  kana: 'たべる',
  romaji: 'taberu',
  furigana: [{ t: '食', r: 'た' }, { t: 'べる' }],
  gloss: ['to eat'],
  jlpt: 5,
  common: true,
  examples: [
    {
      ja: 'ご飯を食べる。',
      f: 'ご｜飯[はん]を｜食[た]べる。',
      en: 'I eat a meal.',
      vi: 'Tôi ăn cơm.',
    },
  ],
  senses: [{ gloss: ['to eat'], examples: [] }],
  kanjiChars: ['食'],
  class: 'v1',
  transitivity: 'vt',
  vi: 'ăn',
}

const sampleGrammar: GrammarEntry = {
  slug: 'naide',
  title: '〜ないで',
  kana: 'ないで',
  romaji: 'naide',
  meaning: 'without doing',
  jlpt: 5,
  summary: 'Do B without doing A.',
  structure: ['Verb［ない form］＋ で', 'Verb-A ＋ ないで ＋ Verb-B'],
  pitfalls: ['Do not confuse with なくて (cause).'],
  examples: [
    {
      ja: '朝ご飯を食べないで出かけた。',
      en: 'I went out without eating breakfast.',
      vi: 'Tôi ra ngoài mà không ăn sáng.',
    },
  ],
  synonyms: [],
  antonyms: [],
  related: [],
  sources: ['bunpro'],
}

describe('EntityPreview wrapper pass-through', () => {
  beforeEach(() => {
    mockGloss = 'en'
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('passes children directly through without wrapper DOM when disabled', () => {
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: true }),
    })
    const html = renderToStaticMarkup(
      <EntityPreview
        disabled
        target={{
          kind: 'section',
          title: 'Dictionary',
          summary: 'Search words',
          highlights: [],
        }}
      >
        <a href="/dictionary">Dictionary</a>
      </EntityPreview>,
    )
    expect(html).toBe('<a href="/dictionary">Dictionary</a>')
  })

  it('passes children directly through on touch/non-hover devices', () => {
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
    })
    const html = renderToStaticMarkup(
      <EntityPreview
        target={{
          kind: 'section',
          title: 'Course',
          summary: '33 chapters',
          highlights: [],
        }}
      >
        <button type="button">Course</button>
      </EntityPreview>,
    )
    expect(html).toBe('<button type="button">Course</button>')
  })
})

describe('EntityPreviewBody strict EN/VI separation', () => {
  beforeEach(() => {
    mockGloss = 'en'
  })

  it('Kanji preview shows Hán Việt + VI meaning only in VI mode, and EN only in EN mode', () => {
    const viEntry = sampleKanji({
      meanings: ['nước'],
      meaningsEn: ['water', 'liquid'],
      hv: 'THỦY',
      vi: 'nước',
    })
    const preview: ResolvedPreview = {
      kind: 'kanji',
      entry: viEntry,
      sampleWords: [['1', 0, 5, 'みず', 'nước', [{ t: '水', r: 'みず' }]]],
    }

    mockGloss = 'vi'
    const viHtml = renderToStaticMarkup(<EntityPreviewBody preview={preview} />)
    expect(viHtml).toContain('水')
    expect(viHtml).toContain('THỦY')
    expect(viHtml).toContain('nước')
    expect(viHtml).toContain('スイ')
    expect(viHtml).toContain('みず')
    expect(viHtml).not.toContain('water')
    expect(viHtml).not.toContain('liquid')

    mockGloss = 'en'
    const enHtml = renderToStaticMarkup(<EntityPreviewBody preview={preview} />)
    expect(enHtml).toContain('水')
    expect(enHtml).toContain('water')
    expect(enHtml).not.toContain('THỦY')
  })

  it('Verb preview renders 3-form conjugation strip and enforces EN/VI separation', () => {
    const viVerb: VerbEntry = {
      ...sampleVerb,
      gloss: ['ăn'],
      senses: [
        {
          gloss: ['ăn'],
          glossEn: ['to eat'],
          examples: [],
        },
      ],
    }
    const preview: ResolvedPreview = {
      kind: 'verb',
      entry: viVerb,
      forms: computeVerbForms(viVerb),
    }

    mockGloss = 'vi'
    const viHtml = renderToStaticMarkup(<EntityPreviewBody preview={preview} />)
    expect(viHtml).toContain('食べます')
    expect(viHtml).toContain('食べて')
    expect(viHtml).toContain('食べない')
    expect(viHtml).toContain('ăn')
    expect(viHtml).toContain('Tôi ăn cơm.')
    expect(viHtml).not.toContain('to eat')
    expect(viHtml).not.toContain('I eat a meal.')

    mockGloss = 'en'
    const enHtml = renderToStaticMarkup(<EntityPreviewBody preview={preview} />)
    expect(enHtml).toContain('to eat')
    expect(enHtml).toContain('I eat a meal.')
    expect(enHtml).not.toContain('Tôi ăn cơm.')
    expect(enHtml).not.toContain('>ăn<')
  })

  it('Vocab preview in VI mode hides untranslated English senses when vi exists', () => {
    mockGloss = 'vi'
    const vocab: VocabEntry = {
      id: '999',
      kanji: '会議',
      kana: 'かいぎ',
      romaji: 'kaigi',
      furigana: [{ t: '会議', r: 'かいぎ' }],
      gloss: ['meeting', 'conference'],
      jlpt: 4,
      common: true,
      examples: [
        { ja: '会議に出る。', en: 'Attend a meeting.' },
      ],
      senses: [{ gloss: ['meeting', 'conference'], examples: [] }],
      kanjiChars: ['会', '議'],
      pos: 'noun',
      vi: 'cuộc họp',
    }
    const html = renderToStaticMarkup(
      <EntityPreviewBody preview={{ kind: 'vocab', entry: vocab }} />,
    )
    expect(html).toContain('cuộc họp')
    expect(html).not.toContain('meeting')
    expect(html).not.toContain('conference')
    expect(html).not.toContain('Attend a meeting.')
  })

  it('Grammar preview renders structure, example, and pitfall with strict EN/VI example', () => {
    mockGloss = 'en'
    const enHtml = renderToStaticMarkup(
      <EntityPreviewBody preview={{ kind: 'grammar', entry: sampleGrammar }} />,
    )
    expect(enHtml).toContain('〜ないで')
    expect(enHtml).toContain('without doing')
    expect(enHtml).toContain('Verb')
    expect(enHtml).toContain('I went out without eating breakfast.')
    expect(enHtml).toContain('Do not confuse with')
    expect(enHtml).not.toContain('Tôi ra ngoài')

    mockGloss = 'vi'
    const viHtml = renderToStaticMarkup(
      <EntityPreviewBody preview={{ kind: 'grammar', entry: sampleGrammar }} />,
    )
    expect(viHtml).toContain('Tôi ra ngoài mà không ăn sáng.')
    expect(viHtml).not.toContain('I went out without eating breakfast.')
  })

  it('Course Grammar preview normalizes Kotodori patterns in EN mode and separates EN/VI', () => {
    const preview: ResolvedPreview = {
      kind: 'course-grammar',
      id: 'g_120',
      entry: {
        ch: 18,
        level: 'N4',
        num: '120',
        pattern: 'Thể thường của V + てしまう (Tiếc nuối)',
        meaning: { en: 'end up doing / regrettably', vi: 'lỡ làm gì đó' },
      },
      point: {
        id: 'g_120',
        num: '120',
        pattern: 'Thể thường của V + てしまう (Tiếc nuối)',
        meaning: { en: 'end up doing / regrettably', vi: 'lỡ làm gì đó' },
        category: 'aux',
        jlptLevel: 'N4',
        chapter: 18,
        order: 1,
        explanation: { en: 'Completion or regret.', vi: 'Hoàn thành hoặc tiếc nuối.' },
        nuances: [],
        formationRules: [
          {
            pos: 'verb',
            form: 'Thể て',
            formEn: 'V-te form',
            formVi: 'Động từ thể て',
            exampleStr: '忘れてしまう',
          },
        ],
        examples: [
          {
            ja: '傘を忘れてしまった。',
            kana: 'かさをわすれてしまった。',
            en: 'I accidentally left my umbrella.',
            vi: 'Tôi lỡ để quên ô rồi.',
          },
        ],
        relatedGrammar: [],
        tags: [],
        requiredVerbForm: [],
      },
    }

    mockGloss = 'en'
    const enHtml = renderToStaticMarkup(<EntityPreviewBody preview={preview} />)
    expect(enHtml).toContain('Plain form of V + てしまう')
    expect(enHtml).toContain('end up doing / regrettably')
    expect(enHtml).toContain('V-te form')
    expect(enHtml).toContain('I accidentally left my umbrella.')
    expect(enHtml).not.toContain('Thể thường')
    expect(enHtml).not.toContain('Tiếc nuối')
    expect(enHtml).not.toContain('lỡ làm')
    expect(enHtml).not.toContain('Tôi lỡ để quên ô rồi.')

    mockGloss = 'vi'
    const viHtml = renderToStaticMarkup(<EntityPreviewBody preview={preview} />)
    expect(viHtml).toContain('Thể thường của V + てしまう (Tiếc nuối)')
    expect(viHtml).toContain('lỡ làm gì đó')
    expect(viHtml).toContain('Động từ thể て')
    expect(viHtml).toContain('Tôi lỡ để quên ô rồi.')
    expect(viHtml).not.toContain('end up doing')
    expect(viHtml).not.toContain('I accidentally left my umbrella.')
  })

  it('Chapter and Section previews render monochrome structured details', () => {
    mockGloss = 'en'
    const chHtml = renderToStaticMarkup(
      <EntityPreviewBody
        preview={{
          kind: 'chapter',
          meta: {
            chapter: 15,
            level: 'N4',
            counts: { vocab: 40, grammar: 5, kanji: 12, reading: 2 },
            preview: ['Thể て + もいいです', '〜てはいけません'],
          },
        }}
      />,
    )
    expect(chHtml).toContain('第15課')
    expect(chHtml).toContain('N4')
    expect(chHtml).toContain('V-te + もいいです')
    expect(chHtml).not.toContain('Thể て')
    expect(chHtml).toContain('40 vocab')

    const secHtml = renderToStaticMarkup(
      <EntityPreviewBody
        preview={{
          kind: 'section',
          badge: 'CRAM',
          title: 'JLPT N4 One-Day Cram',
          summary: 'High-yield exam-eve checklist.',
          highlights: ['166 N4 Kanji', '189 Grammar Points', '172 Katakana Loanwords'],
          hint: 'Click to open cram sheet',
        }}
      />,
    )
    expect(secHtml).toContain('CRAM')
    expect(secHtml).toContain('JLPT N4 One-Day Cram')
    expect(secHtml).toContain('166 N4 Kanji')
    expect(secHtml).toContain('Click to open cram sheet')
  })
})
