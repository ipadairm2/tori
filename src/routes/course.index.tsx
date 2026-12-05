import { createFileRoute, Link } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { L } from '@/lib/lang'
import { loadCourseIndex } from '@/lib/tori/loader'
import type { ChapterMeta } from '@/lib/tori/types'

export const Route = createFileRoute('/course/')({
  loader: () => loadCourseIndex(),
  component: CourseIndexPage,
})

function ChapterCard({ ch }: { ch: ChapterMeta }) {
  const { vocab, grammar, kanji, reading } = ch.counts
  return (
    <EntityPreview target={{ kind: 'chapter', chapter: ch.chapter, prefill: ch }}>
      <Link
        to="/course/$chapter"
        params={{ chapter: String(ch.chapter) }}
        className="fx group flex min-w-0 flex-col gap-1.5 rounded-lg border p-3"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">
            <span lang="ja">第{ch.chapter}課</span>
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {L(`Chapter ${ch.chapter}`, `Bài ${ch.chapter}`)}
            </span>
          </span>
        </div>
        {ch.preview.length > 0 && (
          <span lang="ja" className="truncate text-sm text-muted-foreground">
            {ch.preview.join('・')}
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          {L(
            `${vocab} words · ${grammar} grammar · ${kanji} kanji${reading > 0 ? ` · ${reading} readings` : ''}`,
            `${vocab} từ · ${grammar} ngữ pháp · ${kanji} Kanji${reading > 0 ? ` · ${reading} bài đọc` : ''}`,
          )}
        </span>
      </Link>
    </EntityPreview>
  )
}

function CourseIndexPage() {
  const index = Route.useLoaderData()
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{L('Course', 'Giáo trình')}</h1>
          <p className="text-sm text-muted-foreground">
            {L(
              '33 textbook chapters: vocabulary, grammar, kanji, and reading, chapter by chapter.',
              '33 bài học theo giáo trình: từ vựng, ngữ pháp, Kanji và đọc hiểu theo từng bài.',
            )}
          </p>
        </div>
      </div>
      {(['N5', 'N4'] as const).map((lv) => (
        <section key={lv} className="space-y-2">
          <h2 className="text-lg font-semibold">
            {lv}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {lv === 'N5' ? L('Chapters 1–14', 'Bài 1–14') : L('Chapters 15–33', 'Bài 15–33')}
            </span>
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {index.chapters
              .filter((c) => c.level === lv)
              .map((c) => (
                <ChapterCard key={c.chapter} ch={c} />
              ))}
          </div>
        </section>
      ))}
    </div>
  )
}
