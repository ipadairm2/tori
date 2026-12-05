import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { EntityPreview } from '@/components/preview/EntityPreview'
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
        <EntityPreview
          target={{
            kind: 'section',
            title: L('1-Day Cram Sheet', 'Tóm tắt cấp tốc 1 ngày'),
            badge: L('JLPT N4', 'JLPT N4'),
            summary: L(
              'End-to-end last-day N4 cram sheet with Self-Test mode and readiness tracking.',
              'Bảng ôn tổng hợp N4 trọn vẹn trong 1 ngày kèm chế độ Tự kiểm tra và theo dõi tiến độ.',
            ),
            highlights: [
              L(
                '189 N4 grammar patterns with pitfalls & examples',
                '189 mẫu ngữ pháp N4 kèm bẫy dễ nhầm & ví dụ',
              ),
              L(
                '166 N4 kanji with exam words & furigana sentences',
                '166 Kanji N4 kèm từ ghép & câu ví dụ có furigana',
              ),
              L(
                '844 N4 vocab & 172 Katakana loanwords with source words',
                '844 từ vựng N4 & 172 từ Katakana kèm từ gốc',
              ),
              L(
                'Keigo table, transitivity pairs & exam survival kit',
                'Bảng Kính ngữ, cặp tự – tha động từ & cẩm nang cấp tốc',
              ),
            ],
          }}
        >
          <Link
            to="/cheatsheet/n4-cram"
            className="fx flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium"
          >
            <span className="min-w-0 truncate">
              {L('1-Day Cram Sheet', 'Tóm tắt cấp tốc 1 ngày')}
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </EntityPreview>
        <EntityPreview
          target={{
            kind: 'section',
            title: L('Critical Revision', 'Ôn tập trọng tâm'),
            badge: L('JLPT N4', 'JLPT N4'),
            summary: L(
              'High-yield exam revision targeting recurring JLPT N4 traps, pairs, and sprint priorities.',
              'Ôn tập trọng tâm vào các bẫy hay ra trong đề JLPT N4, cặp dễ nhầm và ưu tiên nước rút.',
            ),
            highlights: [
              L(
                'Tier S/A trap grammar, showdowns & ★ sentence order',
                'Ngữ pháp bẫy hạng S/A, cặp dễ nhầm & sắp xếp câu ★',
              ),
              L(
                'High-frequency tested kanji, anchors & look-alikes',
                'Kanji hay ra thi, chữ trụ cột & chữ gần giống',
              ),
              L(
                'Mistake-prone collocations, M4 paraphrases & M5 usage',
                'Cụm từ dễ nhầm, đồng nghĩa M4 & bẫy cách dùng M5',
              ),
              L(
                'Listening pitfalls & final sprint checklist',
                'Các bẫy nghe hiểu & danh sách ôn nước rút',
              ),
            ],
          }}
        >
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
        </EntityPreview>
      </div>
    </section>
  )
}
