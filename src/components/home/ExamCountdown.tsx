import { Link } from '@tanstack/react-router'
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
    <Link
      to="/exams/critical"
      search={{ tab: 'overview', sub: '' }}
      className="fx flex items-center justify-between gap-4 border p-4"
    >
      <span className="min-w-0">
        <span className="block text-xs tracking-widest text-muted-foreground uppercase">
          {L('JLPT N4 · 6 Dec 2026', 'JLPT N4 · 06/12/2026')}
        </span>
        <span className="mt-1 block font-semibold">
          {L('Critical Revision', 'Ôn tập trọng tâm')}
        </span>
      </span>
      <span className="flex shrink-0 items-end gap-2">
        <DotNumber value={days} />
        <span className="text-xs tracking-widest text-muted-foreground uppercase">
          {L('days left', 'ngày nữa')}
        </span>
      </span>
    </Link>
  )
}
