import { createFileRoute, Link } from '@tanstack/react-router'
import { GlossToggle } from '@/components/course/GlossToggle'
import { loadCourseIndex } from '@/lib/tori/loader'
import type { ChapterMeta } from '@/lib/tori/types'

export const Route = createFileRoute('/course/')({
  loader: () => loadCourseIndex(),
  component: CourseIndexPage,
})

function ChapterCard({ ch }: { ch: ChapterMeta }) {
  const { vocab, grammar, kanji, reading } = ch.counts
  return (
    <Link
      to="/course/$chapter"
      params={{ chapter: String(ch.chapter) }}
      className="group flex min-w-0 flex-col gap-1.5 rounded-lg border p-3 transition-colors duration-100 hover:bg-muted/50"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">
          <span lang="ja">第{ch.chapter}課</span>
          <span className="ml-2 text-sm font-normal text-muted-foreground">Chapter {ch.chapter}</span>
        </span>
      </div>
      {ch.preview.length > 0 && (
        <span lang="ja" className="truncate text-sm text-muted-foreground">
          {ch.preview.join('・')}
        </span>
      )}
      <span className="text-xs text-muted-foreground">
        {vocab} words · {grammar} grammar · {kanji} kanji{reading > 0 && ` · ${reading} readings`}
      </span>
    </Link>
  )
}

function CourseIndexPage() {
  const index = Route.useLoaderData()
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Course</h1>
          <p className="text-sm text-muted-foreground">
            33 textbook chapters: vocabulary, grammar, kanji, and reading, chapter by chapter.
          </p>
        </div>
        <GlossToggle />
      </div>
      {(['N5', 'N4'] as const).map((lv) => (
        <section key={lv} className="space-y-2">
          <h2 className="text-lg font-semibold">
            {lv}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {lv === 'N5' ? 'Chapters 1–14' : 'Chapters 15–33'}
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
