import { createFileRoute } from '@tanstack/react-router'
import { ReadingTab } from '@/components/course/ReadingTab'
import { Chip } from '@/components/ui/chip'
import { L } from '@/lib/lang'
import { loadChapter } from '@/lib/tori/loader'

/** Chapters whose textbook has reading exercises (Kotodori's 読解 page). */
const READING_CHAPTERS = Array.from({ length: 18 }, (_, i) => i + 16)

interface ReadingSearch {
  ch?: number
  item?: string
}

export const Route = createFileRoute('/reading')({
  validateSearch: (s: Record<string, unknown>): ReadingSearch => {
    const ch = Number(s.ch)
    return {
      ch: READING_CHAPTERS.includes(ch) ? ch : undefined,
      item: s.item != null && s.item !== '' ? String(s.item) : undefined,
    }
  },
  loaderDeps: ({ search }) => ({ ch: search.ch ?? READING_CHAPTERS[0] }),
  loader: ({ deps }) => loadChapter(deps.ch),
  component: ReadingPage,
})

function ReadingPage() {
  const shard = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">
            {L('Reading', 'Đọc hiểu')}{' '}
            <span lang="ja" className="text-base font-normal text-muted-foreground">読解</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {L(
              'Read the full text, check the situation, then explore any sentence for its meaning and grammar.',
              'Đọc cả bài, nắm tình huống, rồi chọn từng câu để xem nghĩa và ngữ pháp.',
            )}
          </p>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label={L('Chapter', 'Bài học')}>
        {READING_CHAPTERS.map((ch) => (
          <Chip key={ch} active={ch === shard.chapter} onClick={() => navigate({ search: { ch }, replace: true })}>
            {ch}
          </Chip>
        ))}
      </div>
      <ReadingTab
        key={shard.chapter}
        shard={shard}
        item={search.item}
        onItem={(item) => navigate({ search: { ...search, item }, replace: true })}
      />
    </div>
  )
}
