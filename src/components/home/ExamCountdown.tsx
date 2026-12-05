import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { L } from '@/lib/lang'
import { daysToExam } from '@/lib/tori/exam'

// 3×5 bitmaps, row by row
const DIGITS = [
  '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111',
]

/** A number drawn as a dot matrix; the real text is for screen readers. */
function DotNumber({ value }: { value: number }) {
  const chars = String(value).padStart(2, '0').split('')
  return (
    <>
      <svg viewBox={`0 0 ${chars.length * 4 - 1} 5`} className="h-10 w-auto" fill="currentColor" aria-hidden>
        {chars.flatMap((c, at) =>
          [...DIGITS[Number(c)]].map((on, i) => (
            <circle
              key={`${at}-${i}`}
              cx={at * 4 + (i % 3) + 0.5}
              cy={Math.floor(i / 3) + 0.5}
              r={0.4}
              opacity={on === '1' ? 1 : 0.1}
            />
          )),
        )}
      </svg>
      <span className="sr-only">{value}</span>
    </>
  )
}

export function ExamCountdown() {
  const days = daysToExam()
  if (days === null) return null
  return (
    <section
      aria-label={L('JLPT N4 Exam Countdown', 'Đếm ngược kỳ thi JLPT N4')}
      className="min-w-0 border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="min-w-0">
          <span className="block font-mono text-xs tracking-widest text-muted-foreground uppercase">
            {L('JLPT N4 · 6 Dec 2026', 'JLPT N4 · 06/12/2026')}
          </span>
          <span className="mt-1 block font-semibold">
            {L('Exam Countdown', 'Đếm ngược ngày thi')}
          </span>
        </div>
        <div className="flex shrink-0 items-end gap-2">
          <DotNumber value={days} />
          <span className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
            {L('days left', 'ngày nữa')}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y border-t sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <Link
          to="/cheatsheet/n4-cram"
          className="fx flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium"
        >
          <span className="min-w-0 truncate">
            {L('1-Day Cram Sheet', 'Tóm tắt cấp tốc 1 ngày')}
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </Link>
        <Link
          to="/exams/critical"
          search={{ tab: 'overview', sub: '' }}
          className="fx flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium"
        >
          <span className="min-w-0 truncate">
            {L('Critical Revision', 'Ôn tập trọng tâm')}
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      </div>
    </section>
  )
}
