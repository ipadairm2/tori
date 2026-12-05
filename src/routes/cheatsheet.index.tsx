import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import { ChevronRight, NotebookText } from 'lucide-react'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/cheatsheet/')({
  component: CheatsheetIndexPage,
})

interface CheatsheetCardItem {
  name: string
  to: LinkProps['to']
  what: string
  badge: string
  summary: string
  highlights: string[]
}

/** In-app cheatsheets — skimmable summaries for recall, one page each. */
const CHEATSHEETS: CheatsheetCardItem[] = [
  {
    name: L('JLPT N4 One-Day Cram Sheet', 'Ôn tập cấp tốc JLPT N4 trong 1 ngày'),
    to: '/cheatsheet/n4-cram',
    what: L(
      'End-to-end last-day N4 cram sheet: all 189 grammar patterns with pitfalls & examples, all 166 N4 kanji with exam words & furigana sentences, full N4 verbs & vocabulary with Self-Test mode, plus Keigo, transitivity pairs, and an exam-morning checklist.',
      'Bảng ôn tổng hợp N4 trọn vẹn trong 1 ngày: 189 mẫu ngữ pháp kèm bẫy & ví dụ, 166 Kanji kèm Hán Việt, từ ghép & câu ví dụ có furigana, toàn bộ động từ & từ vựng N4 kèm chế độ Tự kiểm tra, cùng Kính ngữ, cặp tự-tha động từ và danh sách sáng ngày thi.',
    ),
    badge: L('JLPT N4', 'JLPT N4'),
    summary: L(
      '5-tab full N4 cram sheet with Self-Test recall mode and readiness tracking.',
      'Bảng ôn cấp tốc N4 trọn bộ 5 thẻ kèm chế độ Tự kiểm tra và theo dõi tiến độ.',
    ),
    highlights: [
      L(
        '189 N4 grammar patterns with pitfalls & examples',
        '189 mẫu ngữ pháp N4 kèm bẫy dễ nhầm & ví dụ',
      ),
      L(
        '166 N4 kanji with exam words & furigana sentences',
        '166 Kanji N4 kèm Hán Việt, từ ghép & câu ví dụ có furigana',
      ),
      L(
        'Full N4 vocab, verbs & 172 Katakana loanwords with source words',
        'Toàn bộ động từ, từ vựng N4 & 172 từ Katakana kèm từ gốc',
      ),
      L(
        'Survival kit: 6-block plan, Keigo, transitivity & morning checklist',
        'Cẩm nang cấp tốc: lộ trình 6 khung giờ, Kính ngữ & cặp tự – tha động từ',
      ),
    ],
  },
  {
    name: L('Japanese Verb Summary', 'Tóm tắt động từ tiếng Nhật'),
    to: '/cheatsheet/verbs',
    what: L(
      'The three verb types (godan / ichidan / irregular): what they are, how to spot them — including the る-trap lookalikes — and how each conjugates, with a side-by-side form table.',
      'Ba nhóm động từ (godan, ichidan, bất quy tắc): bản chất, cách nhận biết (gồm cả bẫy đuôi る), cách chia và bảng đối chiếu các thể.',
    ),
    badge: L('Conjugation', 'Chia động từ'),
    summary: L(
      'Classify any verb quickly and derive every core form without memorizing isolated tables.',
      'Nhận diện nhanh nhóm động từ và tự suy ra mọi thể chia cốt lõi không cần học vẹt.',
    ),
    highlights: [
      L(
        'Godan vs. Ichidan vs. Irregular (する / 来る) classification',
        'Phân biệt 3 nhóm: Godan, Ichidan và bất quy tắc (する / 来る)',
      ),
      L(
        'The る-trap test & common lookalikes (帰る, 走る, 知る)',
        'Cách tránh bẫy đuôi る và các ngoại lệ hay gặp (帰る, 走る, 知る)',
      ),
      L(
        'Sound-change rules for て / た forms',
        'Quy tắc biến âm khi chia thể て / た',
      ),
      L(
        'Side-by-side form matrix: ます, ない, て, た, potential & passive',
        'Bảng đối chiếu các thể: ます, ない, て, た, khả năng & bị động',
      ),
    ],
  },
  {
    name: L('Japanese Counters', 'Lượng từ tiếng Nhật'),
    to: '/cheatsheet/counters',
    what: L(
      'How counting words work — the grammar, the two number systems, asking how many — plus tables of the universal つ series, the must-know counters, and the common tier, with the sound changes to expect.',
      'Cách dùng lượng từ, ngữ pháp, hai hệ số đếm và cách hỏi số lượng, kèm bảng bộ đếm つ, các lượng từ thiết yếu, nhóm thông dụng và quy tắc biến âm.',
    ),
    badge: L('Counting', 'Đếm số lượng'),
    summary: L(
      'Counter grammar, native vs. Sino-Japanese numbers, and phonetic sound shifts in one view.',
      'Ngữ pháp lượng từ, hai hệ số đếm và các quy tắc biến âm gọn trong một trang.',
    ),
    highlights: [
      L(
        'Universal native つ series (ひとつ〜とお) & asking how many',
        'Bộ đếm đa năng つ (ひとつ〜とお) và cách hỏi số lượng',
      ),
      L(
        'Sound-change rules: rendaku & sokuon patterns',
        'Quy tắc biến âm: trọc âm (濁音) & âm ngắt (促音)',
      ),
      L(
        'Must-know counters: 人, 本, 枚, 台, 冊, 匹, 杯, 階',
        'Các lượng từ thiết yếu: 人, 本, 枚, 台, 冊, 匹, 杯, 階',
      ),
      L(
        'Sentence placement rules & common counter tier',
        'Vị trí lượng từ trong câu và nhóm lượng từ thông dụng',
      ),
    ],
  },
  {
    name: L('Ways to Say "Wear"', 'Các động từ mang nghĩa “mặc, đeo, đội”'),
    to: '/cheatsheet/wearing',
    what: L(
      'Japanese picks the wearing verb by body part: 着る for the torso, 履く from the waist down, かぶる on the head, かける for glasses — a table of all ten with an example each, plus the ている state, the する catch-all, and how to take things off.',
      'Tiếng Nhật chọn động từ theo vị trí trên cơ thể: 着る cho thân trên, 履く từ thắt lưng xuống, かぶる cho đầu, かける cho kính. Bảng 10 động từ kèm ví dụ, trạng thái ている, cách dùng chung する và động từ cởi, tháo.',
    ),
    badge: L('Vocabulary', 'Từ vựng'),
    summary: L(
      'Pick the right wearing verb by body zone, express ongoing state, and use removal verbs.',
      'Chọn đúng động từ mặc, đeo, đội theo vị trí cơ thể, trạng thái đang mặc và cách cởi tháo.',
    ),
    highlights: [
      L(
        'Body-part verb map: 着る (torso), 履く (lower), かぶる (head), かける (glasses)',
        'Bản đồ theo cơ thể: 着る (thân trên), 履く (phần dưới), かぶる (đầu), かける (kính)',
      ),
      L(
        'All 10 wearing verbs with concrete examples & する catch-all',
        'Bảng 10 động từ kèm ví dụ cụ thể và cách dùng chung する',
      ),
      L(
        'Why “is wearing” uses the ている resultant state',
        'Vì sao diễn tả “đang mặc” luôn dùng trạng thái ている',
      ),
      L(
        'Take-off verbs: 脱ぐ (clothes/shoes) vs. 外す (glasses/accessories)',
        'Động từ cởi, tháo: 脱ぐ (quần áo, giày) và 外す (kính, phụ kiện)',
      ),
    ],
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
            <EntityPreview
              target={{
                kind: 'section',
                title: c.name,
                badge: c.badge,
                summary: c.summary,
                highlights: c.highlights,
              }}
            >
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
            </EntityPreview>
          </li>
        ))}
      </ul>
    </div>
  )
}
