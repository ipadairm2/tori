import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import { ArrowLeftRight, BookMarked, ChevronRight, Volume2 } from 'lucide-react'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/reference/')({
  component: ReferenceIndexPage,
})

const REFERENCES: {
  title: string
  ja: string
  to: LinkProps['to']
  description: string
  icon: typeof ArrowLeftRight
}[] = [
  {
    title: L('Transitivity Pairs', 'Tự động từ & tha động từ'),
    ja: '自動詞と他動詞',
    to: '/reference/transitivity',
    description: L(
      'Transitive (を) and intransitive (が) verb pairs grouped by ending patterns, with examples and Chapter 19 てある / ている notes.',
      'Các cặp tha động từ (を) và tự động từ (が) nhóm theo đuôi từ, kèm ví dụ và ghi chú てある / ている của Bài 19.',
    ),
    icon: ArrowLeftRight,
  },
  {
    title: L('Usage & Nuances', 'Cách dùng & sắc thái'),
    ja: '使い方',
    to: '/reference/usage',
    description: L(
      'Near-synonym verbs (wear, play, know, return…), fixed verb-particle collocations, and 〜て auxiliary verbs with common traps.',
      'Nhóm động từ gần nghĩa (mặc, chơi, biết, về…), cụm động từ đi với trợ từ cố định và trợ động từ 〜て kèm các lỗi hay gặp.',
    ),
    icon: BookMarked,
  },
  {
    title: L('Homophones', 'Từ đồng âm'),
    ja: '同音異義語',
    to: '/reference/homophones',
    description: L(
      'Same-reading word groups side by side so you can distinguish kanji and meanings at a glance.',
      'Đặt các nhóm từ đọc giống nhau cạnh nhau để phân biệt nhanh kanji và nghĩa.',
    ),
    icon: Volume2,
  },
]

function ReferenceIndexPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{L('Reference', 'Tra cứu')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {L(
              'Focused Japanese usage guides — verb pairs, near-synonyms, particles, and homophones.',
              'Hướng dẫn nhanh cách dùng tiếng Nhật: cặp động từ, từ gần nghĩa, trợ từ và từ đồng âm.',
            )}
          </p>
        </div>
      </div>

      <ul className="indexed space-y-3">
        {REFERENCES.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.title}>
              <Link
                to={item.to}
                className="fx flex items-center gap-3 rounded-lg border p-4"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon className="size-4.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{item.title}</span>
                    <span lang="ja" className="text-xs text-muted-foreground">
                      {item.ja}
                    </span>
                  </span>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
