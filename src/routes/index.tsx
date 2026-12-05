import { createFileRoute, Link } from '@tanstack/react-router'
import { BookOpen, Flame, ListChecks, Target } from 'lucide-react'
import { ExamCountdown } from '@/components/home/ExamCountdown'
import { QuickAccess } from '@/components/home/QuickAccess'
import { SyncNowButton } from '@/components/sync/SyncNowButton'
import { Button } from '@/components/ui/button'
import { L } from '@/lib/lang'
import { useProgress } from '@/lib/progress/context'
import { streakAtRisk, streakBroken } from '@/lib/progress/streak'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: Dashboard,
})

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  highlight,
  hash,
}: {
  icon: typeof Flame
  label: string
  value: string
  sub?: string
  highlight?: boolean
  /** links the card to /progress; '' targets the top of the page */
  hash?: string
}) {
  const inner = (
    <>
      <div className="flex items-center gap-1.5 pr-6 text-xs text-muted-foreground">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </div>
      <div className={cn('mt-1.5 text-2xl font-semibold tabular-nums', highlight && 'text-primary')}>
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </>
  )
  if (hash === undefined) {
    return (
      <div data-indexed-tile className="relative border bg-card p-4">
        {inner}
      </div>
    )
  }
  return (
    <Link
      to="/progress"
      hash={hash || undefined}
      title={L('open the progress page', 'mở trang tiến độ')}
      className="fx block border bg-card p-4"
    >
      {inner}
    </Link>
  )
}

function Dashboard() {
  const { progress } = useProgress()

  const totalAnswers = progress.sessions.reduce((a, s) => a + s.total, 0)
  const totalCorrect = progress.sessions.reduce((a, s) => a + s.correct, 0)
  const accuracy = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : null
  const verbsSeen = Object.keys(progress.verbs).length
  const broken = streakBroken(progress.streak)
  const shownStreak = broken ? 0 : progress.streak.current
  const atRisk = !broken && streakAtRisk(progress.streak)

  return (
    // roomier than other pages on purpose — the dashboard felt dense
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">
          <span lang="ja" className="text-primary">
            鳥
          </span>{' '}
          tori
          <span className="cursor-block" aria-hidden />
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            'A textbook course, JLPT exam prep, and a full dictionary.',
            'Giáo trình bài bản, luyện đề JLPT và từ điển đầy đủ.',
          )}
        </p>
      </div>

      <ExamCountdown />

      <div className="space-y-3">
        <div className="indexed grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          <StatCard
            icon={Flame}
            label={L('Day streak', 'Chuỗi ngày')}
            value={String(shownStreak)}
            sub={
              atRisk
                ? L('at risk — study today!', 'sắp mất chuỗi, hãy học hôm nay!')
                : progress.streak.best > 0
                  ? L(`best: ${progress.streak.best}`, `kỷ lục: ${progress.streak.best}`)
                  : L('do a quiz to start one', 'làm bài luyện tập để bắt đầu')
            }
            highlight={shownStreak > 0 && !atRisk}
          />
          <StatCard
            icon={Target}
            label={L('Accuracy', 'Độ chính xác')}
            value={accuracy === null ? '—' : `${accuracy}%`}
            sub={
              totalAnswers > 0
                ? L(`${totalCorrect}/${totalAnswers} answers`, `${totalCorrect}/${totalAnswers} câu`)
                : undefined
            }
            hash=""
          />
          <StatCard
            icon={BookOpen}
            label={L('Words practiced', 'Từ đã luyện')}
            value={String(verbsSeen)}
            hash="words"
          />
          <StatCard
            icon={ListChecks}
            label={L('Sessions', 'Phiên học')}
            value={String(progress.sessions.length)}
            hash="sessions"
          />
        </div>
        {/* hidden unless Drive is linked — most visitors never see it */}
        <SyncNowButton withStatus className="justify-end" />
      </div>

      {/* phones: full-width stacked; sm+: inline row */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        <Button size="lg" asChild className="min-h-11 w-full sm:w-auto">
          <Link to="/quiz">{L('Start a Quiz', 'Bắt đầu luyện tập')}</Link>
        </Button>
        <Button size="lg" variant="outline" asChild className="min-h-11 w-full sm:w-auto">
          <Link to="/dictionary">{L('Browse Dictionary', 'Mở từ điển')}</Link>
        </Button>
        <Button size="lg" variant="outline" asChild className="min-h-11 w-full sm:w-auto">
          <Link to="/progress">{L('View Progress', 'Xem tiến độ')}</Link>
        </Button>
      </div>

      <hr className="border-border" />

      {/* the verb cheatsheet that used to live here moved to /cheatsheet/verbs */}
      <QuickAccess />
    </div>
  )
}
