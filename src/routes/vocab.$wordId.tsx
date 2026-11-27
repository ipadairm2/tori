import { CourseExamples } from '@/components/verbs/CourseExamples'
import { CourseWordLinks } from '@/components/verbs/CourseWordLinks'
import { useWordGloss } from '@/components/verbs/word-gloss'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { BackButton } from '@/components/layout/BackButton'
import { WordPractice } from '@/components/progress/WordPractice'
import { ExampleSentences } from '@/components/verbs/ExampleSentences'
import { Furigana } from '@/components/verbs/Furigana'
import { KanjiBreakdown } from '@/components/verbs/KanjiBreakdown'
import { MeaningsAccordion } from '@/components/verbs/MeaningsAccordion'
import { LevelBadge } from '@/components/verbs/VerbBadges'
import { AdjectiveInflectionTable } from '@/components/vocab/AdjectiveInflectionTable'
import { PosBadge } from '@/components/vocab/PosBadge'
import { RelatedWords } from '@/components/vocab/RelatedWords'
import { findVocab } from '@/lib/data/loader'
import type { VocabEntry } from '@/lib/data/types'
import { L } from '@/lib/lang'

async function resolveIds(ids: string[] | undefined): Promise<VocabEntry[]> {
  if (!ids || ids.length === 0) return []
  const words = await Promise.all(ids.map(findVocab))
  return words.filter((w): w is VocabEntry => Boolean(w))
}

export const Route = createFileRoute('/vocab/$wordId')({
  loader: async ({ params }) => {
    const word = await findVocab(params.wordId)
    if (!word) throw notFound()
    const [antonyms, synonyms] = await Promise.all([
      resolveIds(word.antonyms),
      resolveIds(word.synonyms),
    ])
    return { word, antonyms, synonyms }
  },
  component: VocabDetailPage,
  notFoundComponent: () => (
    <div className="py-16 text-center">
      <p className="text-muted-foreground">
        {L("This word doesn't exist.", 'Từ này không tồn tại.')}
      </p>
      <Link
        to="/vocab"
        className="mt-3 inline-block text-primary underline-offset-2 hover:underline"
      >
        {L('Back to the vocabulary list', 'Về danh sách từ vựng')}
      </Link>
    </div>
  ),
})

function VocabDetailPage() {
  const meaning = useWordGloss()
  const { word, antonyms, synonyms } = Route.useLoaderData()
  return (
    <div className="space-y-8">
      <header>
        <div className="mb-2">
          <BackButton fallback="/vocab" label={L('Non-Verb Vocabulary', 'Từ vựng')} />
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <Furigana segments={word.furigana} className="text-4xl leading-tight" />
          <span lang="ja" className="text-lg text-muted-foreground">
            {word.kana}
          </span>
          <span className="text-sm text-muted-foreground">{word.romaji}</span>
        </div>
        <p className="mt-2 text-base">{meaning(word)}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <LevelBadge level={word.jlpt} />
          <PosBadge pos={word.pos} />
          {word.common && (
            <span className="text-xs text-muted-foreground">
              {L('· common word', '· từ thông dụng')}
            </span>
          )}
        </div>
        <CourseWordLinks word={word} />
        <WordPractice id={word.id} />
      </header>

      <MeaningsAccordion senses={word.senses} vi={word.vi} />

      {word.examples.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Example Sentences', 'Câu ví dụ')}</h2>
          <ExampleSentences examples={word.examples} />
        </section>
      )}

      <CourseExamples word={word} />

      <AdjectiveInflectionTable word={word} />

      <RelatedWords title={L('Antonyms', 'Từ trái nghĩa')} words={antonyms} />
      <RelatedWords title={L('See also', 'Xem thêm')} words={synonyms} />

      {word.kanjiChars.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Kanji', 'Kanji')}</h2>
          <KanjiBreakdown chars={word.kanjiChars} />
        </section>
      )}
    </div>
  )
}
