import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { GrammarTab } from '@/components/course/GrammarTab'
import { KanjiTab } from '@/components/course/KanjiTab'
import { ReadingTab } from '@/components/course/ReadingTab'
import { VocabTab } from '@/components/course/VocabTab'
import { BackButton } from '@/components/layout/BackButton'
import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { L } from '@/lib/lang'
import { CHAPTER_COUNT, isChapter, loadChapter } from '@/lib/tori/loader'

const TABS = ['vocab', 'grammar', 'kanji', 'reading'] as const
type Tab = (typeof TABS)[number]
const TAB_LABEL: Record<Tab, string> = {
  vocab: L('Vocabulary', 'Từ vựng'),
  grammar: L('Grammar', 'Ngữ pháp'),
  kanji: 'Kanji',
  reading: L('Reading', 'Đọc hiểu'),
}

interface ChapterSearch {
  tab?: Tab
  /** tab-specific selection, e.g. a grammar id or reading exercise key */
  item?: string
}

export const Route = createFileRoute('/course/$chapter')({
  validateSearch: (s: Record<string, unknown>): ChapterSearch => {
    const out: ChapterSearch = {}
    if (TABS.includes(s.tab as Tab)) out.tab = s.tab as Tab
    if (s.item != null && s.item !== '') out.item = String(s.item)
    return out
  },
  loader: async ({ params }) => {
    const ch = Number(params.chapter)
    if (!isChapter(ch)) throw notFound()
    return loadChapter(ch)
  },
  component: ChapterPage,
  notFoundComponent: () => (
    <div className="py-16 text-center">
      <p className="text-muted-foreground">
        {L('There is no such chapter.', 'Không tìm thấy bài học này.')}
      </p>
      <Link to="/course" className="mt-3 inline-block text-primary underline-offset-2 hover:underline">
        {L('Back to the course', 'Về giáo trình')}
      </Link>
    </div>
  ),
})

function ChapterPage() {
  const shard = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const hasReading = Object.keys(shard.reading.passages).length + shard.reading.practice.length > 0
  const tabs = TABS.filter((t) => t !== 'reading' || hasReading)
  const tab: Tab = search.tab && tabs.includes(search.tab) ? search.tab : 'vocab'
  const ch = shard.chapter
  const counts: Record<Tab, number> = {
    vocab: shard.vocab.length,
    grammar: shard.grammar.length,
    kanji: shard.kanji.length,
    reading: Object.keys(shard.reading.passages).length + shard.reading.practice.length,
  }

  return (
    <div className="space-y-4">
      <header className="space-y-2">
        <BackButton fallback="/course" label={L('Course', 'Giáo trình')} />
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h1 className="text-2xl font-semibold">
            <span lang="ja">第{ch}課</span>
            <span className="ml-2 text-base font-normal text-muted-foreground">
              {L(`Chapter ${ch}`, `Bài ${ch}`)} · {shard.level}
            </span>
          </h1>
          <div className="flex items-center gap-1">
            {ch > 1 && (
              <Link
                to="/course/$chapter"
                params={{ chapter: String(ch - 1) }}
                search={{ tab: search.tab }}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={L('Previous chapter', 'Bài trước')}
              >
                <ChevronLeft className="size-4" />
              </Link>
            )}
            {ch < CHAPTER_COUNT && (
              <Link
                to="/course/$chapter"
                params={{ chapter: String(ch + 1) }}
                search={{ tab: search.tab }}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={L('Next chapter', 'Bài sau')}
              >
                <ChevronRight className="size-4" />
              </Link>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <SegmentedTabs aria-label={L('Chapter sections', 'Các phần của bài')}>
            {tabs.map((t) => (
              <SegmentedTab
                key={t}
                active={t === tab}
                onClick={() => navigate({ search: { tab: t === 'vocab' ? undefined : t }, replace: true })}
              >
                {TAB_LABEL[t]}
                <span className="ml-1.5 text-xs text-muted-foreground">{counts[t]}</span>
              </SegmentedTab>
            ))}
          </SegmentedTabs>
        </div>
      </header>

      {tab === 'vocab' && <VocabTab shard={shard} />}
      {tab === 'grammar' && (
        <GrammarTab shard={shard} item={search.item} onItem={(item) => navigate({ search: { ...search, item }, replace: true })} />
      )}
      {tab === 'kanji' && <KanjiTab shard={shard} />}
      {tab === 'reading' && (
        <ReadingTab shard={shard} item={search.item} onItem={(item) => navigate({ search: { ...search, item }, replace: true })} />
      )}
    </div>
  )
}
