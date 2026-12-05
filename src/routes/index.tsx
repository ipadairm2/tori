import { useEffect, useState } from 'react'
import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import { ArrowUpRight, BookOpen, Flame, ListChecks, Target } from 'lucide-react'
import { GlossToggle } from '@/components/course/GlossToggle'
import { ExamCountdown } from '@/components/home/ExamCountdown'
import { QuickAccess } from '@/components/home/QuickAccess'
import { SyncNowButton } from '@/components/sync/SyncNowButton'
import { Button } from '@/components/ui/button'
import { L } from '@/lib/lang'
import { useProgress } from '@/lib/progress/context'
import { streakAtRisk, streakBroken } from '@/lib/progress/streak'
import { daysToExam } from '@/lib/tori/exam'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: Dashboard,
})

const QUICK_JUMPS: { to: LinkProps['to']; label: string }[] = [
  { to: '/cheatsheet/n4-cram', label: L('1-Day Cram Sheet', 'Tóm tắt cấp tốc 1 ngày') },
  { to: '/parser', label: L('Sentence Parser', 'Phân tích câu') },
  { to: '/exams', label: L('JLPT Exams', 'Đề thi JLPT') },
  { to: '/quiz', label: L('Practice Quiz', 'Luyện tập') },
]

const KEY_DECK: { keys: readonly string[]; label: string }[] = [
  { keys: ['⌘K'], label: L('Search', 'Tìm kiếm') },
  { keys: ['G', 'D'], label: L('Dictionary', 'Từ điển') },
  { keys: ['G', 'K'], label: L('Kanji', 'Kanji') },
  { keys: ['G', 'G'], label: L('Grammar', 'Ngữ pháp') },
  { keys: ['G', 'C'], label: L('Course', 'Giáo trình') },
  { keys: ['G', 'Q'], label: L('Quiz', 'Luyện tập') },
  { keys: ['G', 'P'], label: L('Parser', 'Phân tích câu') },
]

function RailClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <time dateTime={now.toISOString()} className="font-mono text-xs tabular-nums text-foreground">
      {now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })}
    </time>
  )
}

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
  const examDays = daysToExam()

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-7">
      {/* roomier than other pages on purpose — the dashboard felt dense */}
      <div className="min-w-0 space-y-10">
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
          {/* hidden unless Drive is linked — on desktop SyncNowButton moves into the telemetry rail */}
          <SyncNowButton withStatus className="justify-end lg:hidden" />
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

      {/* desktop-only sticky instrument rail (>=1024px) */}
      <aside
        aria-label={L('Desktop instrument rail', 'Bảng điều khiển nhanh')}
        className="hidden lg:sticky lg:top-20 lg:flex lg:flex-col lg:gap-4"
      >
        {/* Panel 1 — Session Telemetry */}
        <section className="border bg-card">
          <div className="flex items-center justify-between border-b border-border/60 px-3.5 py-2">
            <span className="font-mono text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
              TELEMETRY // TORI
            </span>
            <RailClock />
          </div>
          <div className="space-y-3 p-3.5 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-muted-foreground">{L('Streak', 'Chuỗi ngày')}</span>
              <span className="font-mono font-semibold tabular-nums">
                {L(`${shownStreak}d`, `${shownStreak} ngày`)}
                {atRisk && (
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    ({L('at risk', 'sắp mất')})
                  </span>
                )}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">{L('Accuracy', 'Độ chính xác')}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {accuracy === null ? '—' : `${accuracy}%`}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden bg-muted">
                <div
                  className={cn(
                    'meter h-full',
                    accuracy !== null && accuracy < 60 ? 'bar-weak' : 'bg-primary',
                  )}
                  style={{ width: `${accuracy ?? 0}%` }}
                />
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-muted-foreground">{L('Words practiced', 'Từ đã luyện')}</span>
              <span className="font-mono font-semibold tabular-nums">{verbsSeen}</span>
            </div>

            {examDays !== null && (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">{L('JLPT N4 Exam', 'Kỳ thi JLPT N4')}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {L(`T−${examDays}d`, `Còn ${examDays} ngày`)}
                </span>
              </div>
            )}

            <SyncNowButton withStatus className="border-t border-border/60 pt-2.5" />
          </div>
        </section>

        {/* Panel 2 — Quick Switches & Jumps */}
        <section className="border bg-card">
          <div className="border-b border-border/60 px-3.5 py-2 font-mono text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
            {L('Quick Switches', 'Chuyển nhanh')}
          </div>
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
            <span className="text-muted-foreground">{L('Meaning gloss', 'Ngôn ngữ nghĩa')}</span>
            <GlossToggle />
          </div>
          <nav
            aria-label={L('Quick jumps', 'Truy cập nhanh')}
            className="divide-y divide-border/60 border-t border-border/60"
          >
            {QUICK_JUMPS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="fx group flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium"
              >
                <span className="truncate">{label}</span>
                <ArrowUpRight
                  className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-100 ease-snap group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden
                />
              </Link>
            ))}
          </nav>
        </section>

        {/* Panel 3 — Keyboard Deck */}
        <section className="border bg-card">
          <div className="border-b border-border/60 px-3.5 py-2 font-mono text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
            {L('Keyboard Deck', 'Phím tắt')}
          </div>
          <ul className="divide-y divide-border/60 text-xs">
            {KEY_DECK.map(({ keys, label }) => (
              <li key={keys.join('-')} className="flex items-center justify-between gap-2 px-3.5 py-1.5">
                <span className="text-muted-foreground">{label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {keys.map((k) => (
                    <kbd key={k} className="kbd">
                      {k}
                    </kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}
