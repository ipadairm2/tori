import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import { ChevronRight, NotebookText } from 'lucide-react'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/cheatsheet/')({
  component: CheatsheetIndexPage,
})

/** In-app cheatsheets — skimmable summaries for recall, one page each. */
const CHEATSHEETS: { name: string; to: LinkProps['to']; what: string }[] = [
  {
    name: L('JLPT N4 One-Day Cram Sheet', 'Ôn tập cấp tốc JLPT N4 trong 1 ngày'),
    to: '/cheatsheet/n4-cram',
    what: L(
      'End-to-end last-day N4 cram sheet: all 189 grammar patterns with pitfalls & examples, all 166 N4 kanji with exam words & furigana sentences, full N4 verbs & vocabulary with Self-Test mode, plus Keigo, transitivity pairs, and an exam-morning checklist.',
      'Bảng ôn tổng hợp N4 trọn vẹn trong 1 ngày: 189 mẫu ngữ pháp kèm bẫy & ví dụ, 166 Kanji kèm Hán Việt, từ ghép & câu ví dụ có furigana, toàn bộ động từ & từ vựng N4 kèm chế độ Tự kiểm tra, cùng Kính ngữ, cặp tự-tha động từ và danh sách sáng ngày thi.',
    ),
  },
  {
    name: L('Japanese Verb Summary', 'Tóm tắt động từ tiếng Nhật'),
    to: '/cheatsheet/verbs',
    what: L(
      'The three verb types (godan / ichidan / irregular): what they are, how to spot them — including the る-trap lookalikes — and how each conjugates, with a side-by-side form table.',
      'Ba nhóm động từ (godan, ichidan, bất quy tắc): bản chất, cách nhận biết (gồm cả bẫy đuôi る), cách chia và bảng đối chiếu các thể.',
    ),
  },
  {
    name: L('Japanese Counters', 'Lượng từ tiếng Nhật'),
    to: '/cheatsheet/counters',
    what: L(
      'How counting words work — the grammar, the two number systems, asking how many — plus tables of the universal つ series, the must-know counters, and the common tier, with the sound changes to expect.',
      'Cách dùng lượng từ, ngữ pháp, hai hệ số đếm và cách hỏi số lượng, kèm bảng bộ đếm つ, các lượng từ thiết yếu, nhóm thông dụng và quy tắc biến âm.',
    ),
  },
  {
    name: L('Ways to Say "Wear"', 'Các động từ mang nghĩa “mặc, đeo, đội”'),
    to: '/cheatsheet/wearing',
    what: L(
      'Japanese picks the wearing verb by body part: 着る for the torso, 履く from the waist down, かぶる on the head, かける for glasses — a table of all ten with an example each, plus the ている state, the する catch-all, and how to take things off.',
      'Tiếng Nhật chọn động từ theo vị trí trên cơ thể: 着る cho thân trên, 履く từ thắt lưng xuống, かぶる cho đầu, かける cho kính. Bảng 10 động từ kèm ví dụ, trạng thái ている, cách dùng chung する và động từ cởi, tháo.',
    ),
  },
]

function CheatsheetIndexPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{L('Cheatsheet', 'Tóm tắt')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            'Compact summaries to learn the key ideas once and refresh them at a glance later.',
            'Các bản tóm tắt gọn để nắm ý chính một lần và xem lại nhanh khi cần.',
          )}
        </p>
      </div>

      <ul className="indexed space-y-3">
        {CHEATSHEETS.map((c) => (
          <li key={c.name}>
            <Link
              to={c.to}
              className="fx flex items-center gap-3 rounded-lg border p-4"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <NotebookText className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{c.name}</span>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{c.what}</p>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
