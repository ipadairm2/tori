import { CourseExamples } from '@/components/verbs/CourseExamples'
import { CourseWordLinks } from '@/components/verbs/CourseWordLinks'
import { useWordGloss } from '@/components/verbs/word-gloss'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { ConjugationTable } from '@/components/verbs/ConjugationTable'
import { ExampleSentences } from '@/components/verbs/ExampleSentences'
import { Furigana } from '@/components/verbs/Furigana'
import { MeaningsAccordion } from '@/components/verbs/MeaningsAccordion'
import { KanjiBreakdown } from '@/components/verbs/KanjiBreakdown'
import { ClassBadge, LevelBadge, TransBadge } from '@/components/verbs/VerbBadges'
import { BackButton } from '@/components/layout/BackButton'
import { WordPractice } from '@/components/progress/WordPractice'
import { CLASS_LABELS } from '@/lib/conjugation'
import { findVerb } from '@/lib/data/loader'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/verbs/$verbId')({
  loader: async ({ params }) => {
    const verb = await findVerb(params.verbId)
    if (!verb) throw notFound()
    return verb
  },
  component: VerbDetailPage,
  notFoundComponent: () => (
    <div className="py-16 text-center">
      <p className="text-muted-foreground">
        {L("This verb doesn't exist.", 'Động từ này không tồn tại.')}
      </p>
      <Link
        to="/verbs"
        className="mt-3 inline-block text-primary underline-offset-2 hover:underline"
      >
        {L('Back to the verb list', 'Về danh sách động từ')}
      </Link>
    </div>
  ),
})

function VerbDetailPage() {
  const meaning = useWordGloss()
  const verb = Route.useLoaderData()
  return (
    <div className="space-y-8">
      <header>
        <div className="mb-2">
          <BackButton fallback="/verbs" label={L('Verb Vocabulary', 'Động từ')} />
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <Furigana segments={verb.furigana} className="text-4xl leading-tight" />
          <span lang="ja" className="text-lg text-muted-foreground">
            {verb.kana}
          </span>
          <span className="text-sm text-muted-foreground">{verb.romaji}</span>
        </div>
        <p className="mt-2 text-base">{meaning(verb)}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <LevelBadge level={verb.jlpt} />
          <ClassBadge cls={verb.class} />
          <TransBadge trans={verb.transitivity} />
          <span className="text-xs text-muted-foreground">{CLASS_LABELS[verb.class]}</span>
          {verb.common && (
            <span className="text-xs text-muted-foreground">
              {L('· common verb', '· động từ thông dụng')}
            </span>
          )}
        </div>
        <CourseWordLinks word={verb} />
        <WordPractice id={verb.id} />
      </header>

      <MeaningsAccordion senses={verb.senses} vi={verb.vi} />

      {verb.examples.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Example Sentences', 'Câu ví dụ')}</h2>
          <ExampleSentences examples={verb.examples} />
        </section>
      )}

      <CourseExamples word={verb} />

      <section>
        <h2 className="mb-2 text-lg font-semibold">{L('Conjugations', 'Chia động từ')}</h2>
        <p className="mb-3 text-xs text-muted-foreground">
          {L('Click a row to see how the form is built.', 'Nhấn vào một dòng để xem cách chia.')}
        </p>
        <ConjugationTable verb={verb} />
      </section>

      {verb.kanjiChars.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Kanji', 'Kanji')}</h2>
          <KanjiBreakdown chars={verb.kanjiChars} />
        </section>
      )}
    </div>
  )
}
