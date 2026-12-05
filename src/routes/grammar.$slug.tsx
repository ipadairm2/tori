import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { BookOpen, TriangleAlert } from 'lucide-react'
import { GrammarStructure } from '@/components/grammar/GrammarStructure'
import { RelatedGrammar, type ResolvedRelation } from '@/components/grammar/RelatedGrammar'
import { BackButton } from '@/components/layout/BackButton'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { LevelBadge } from '@/components/verbs/VerbBadges'
import { ExampleSentences } from '@/components/verbs/ExampleSentences'
import { loadLexicon } from '@/lib/data/lexicon'
import { findGrammar, loadGrammarLevels } from '@/lib/data/loader'
import type { GrammarEntry, GrammarRelation } from '@/lib/data/types'
import { L } from '@/lib/lang'

/**
 * Relations resolve-and-filter (like resolveIds on the vocab detail page):
 * a slug whose level isn't authored yet simply renders no card. findGrammar
 * already loaded every level, so this is in-memory.
 */
function resolveRelations(
  relations: GrammarRelation[],
  all: GrammarEntry[],
): ResolvedRelation[] {
  return relations.flatMap((rel) => {
    const entry = all.find((g) => g.slug === rel.slug)
    return entry ? [{ entry, note: rel.note }] : []
  })
}

export const Route = createFileRoute('/grammar/$slug')({
  loader: async ({ params }) => {
    const [entry, lexicon] = await Promise.all([findGrammar(params.slug), loadLexicon()])
    if (!entry) throw notFound()
    const all = await loadGrammarLevels([5, 4, 3, 2, 1]) // already cached by findGrammar
    return {
      entry,
      courseRefs: lexicon.grammar[entry.slug] ?? [],
      synonyms: resolveRelations(entry.synonyms, all),
      antonyms: resolveRelations(entry.antonyms, all),
      related: resolveRelations(entry.related, all),
    }
  },
  component: GrammarDetailPage,
  notFoundComponent: () => (
    <div className="py-16 text-center">
      <p className="text-muted-foreground">
        {L("This grammar point doesn't exist.", 'Mẫu ngữ pháp này không tồn tại.')}
      </p>
      <Link
        to="/grammar"
        className="mt-3 inline-block text-primary underline-offset-2 hover:underline"
      >
        {L('Back to the grammar list', 'Về danh sách ngữ pháp')}
      </Link>
    </div>
  ),
})

function GrammarDetailPage() {
  const { entry, courseRefs, synonyms, antonyms, related } = Route.useLoaderData()
  return (
    <div className="space-y-8">
      <header>
        <div className="mb-2">
          <BackButton fallback="/grammar" label={L('Grammar Points', 'Ngữ pháp')} />
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <span lang="ja" className="text-4xl leading-tight">
            {entry.title}
          </span>
          {entry.kana !== entry.title && (
            <span lang="ja" className="text-lg text-muted-foreground">
              {entry.kana}
            </span>
          )}
          <span className="text-sm text-muted-foreground">{entry.romaji}</span>
        </div>
        <p className="mt-2 text-base">{entry.meaning}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <LevelBadge level={entry.jlpt} />
          {entry.levelNote && (
            <span className="text-xs text-muted-foreground">· {entry.levelNote}</span>
          )}
        </div>
      </header>

      <section>
        <h2 className="mb-2 text-lg font-semibold">{L('What It Does', 'Ý nghĩa & cách dùng')}</h2>
        <p className="text-[0.95rem] leading-relaxed">{entry.summary}</p>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">{L('How to Use', 'Cấu trúc')}</h2>
        <GrammarStructure structure={entry.structure} />
      </section>

      {entry.pitfalls.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Watch Out', 'Lưu ý')}</h2>
          <ul className="space-y-2">
            {entry.pitfalls.map((pitfall, i) => (
              <li key={i} className="flex gap-2.5 rounded-md border p-3 text-sm leading-relaxed">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <span>{pitfall}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-lg font-semibold">{L('Example Sentences', 'Câu ví dụ')}</h2>
        <ExampleSentences examples={entry.examples} />
      </section>

      {courseRefs.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">{L('Taught in the Course', 'Có trong giáo trình')}</h2>
          <div className="flex flex-wrap gap-2">
            {courseRefs.map((ref) => (
              <EntityPreview key={ref.id} target={{ kind: 'course-grammar', id: ref.id }}>
                <Link
                  to="/course/$chapter"
                  params={{ chapter: String(ref.ch) }}
                  search={{ tab: 'grammar', item: ref.id }}
                  className="fx inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium"
                >
                  <BookOpen className="size-3.5 text-muted-foreground" />
                  {L(`Chapter ${ref.ch}`, `Bài ${ref.ch}`)}
                </Link>
              </EntityPreview>
            ))}
          </div>
        </section>
      )}

      <RelatedGrammar title={L('Similar Grammar', 'Ngữ pháp tương tự')} relations={synonyms} />
      <RelatedGrammar title={L('Opposite Grammar', 'Ngữ pháp trái nghĩa')} relations={antonyms} />
      <RelatedGrammar title={L('See Also', 'Xem thêm')} relations={related} />
    </div>
  )
}
