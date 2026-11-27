import { Fragment, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, ChevronDown, ExternalLink } from 'lucide-react'
import { FeedbackAccordion } from '@/components/quiz/FeedbackAccordion'
import { COUNT_SEQUENCE, countWith, type CounterRule } from '@/lib/counters'
import { L } from '@/lib/lang'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/cheatsheet/counters')({
  component: CounterCheatsheetPage,
})

/**
 * Counters cheatsheet — static content by design, like the verb summary.
 * Scope and groupings follow Tofugu's counters guide + list (credited at
 * the bottom). Rows with a `rule` expand into a generated 1–100 counting
 * sequence (src/lib/counters.ts); rows without one prefer native ひと・ふた
 * counting or calendar readings, where a generated kango sequence would
 * mislead.
 */

/** One ruby pair, for inline examples. */
function R({ k, r }: { k: string; r: string }) {
  return (
    <ruby>
      {k}
      <rt>{r}</rt>
    </ruby>
  )
}

/** The wago series — counts almost anything. [kanji, reading] per 1–10. */
const TSU_SERIES: [string, string][] = [
  ['一つ', 'ひとつ'],
  ['二つ', 'ふたつ'],
  ['三つ', 'みっつ'],
  ['四つ', 'よっつ'],
  ['五つ', 'いつつ'],
  ['六つ', 'むっつ'],
  ['七つ', 'ななつ'],
  ['八つ', 'やっつ'],
  ['九つ', 'ここのつ'],
  ['十', 'とお'],
]

interface CounterRow {
  counter: string
  reading: string
  counts: string
  notes?: string
  /** present = the row expands into a generated counting sequence */
  rule?: CounterRule
}

const MUST_KNOW: CounterRow[] = [
  { counter: '本', reading: 'ほん', counts: L('long, thin things — pens, bottles, umbrellas, trains, phone calls', 'vật dài, mảnh: bút, chai, ô, tàu, cuộc gọi'), notes: 'いっぽん・さんぼん・ろっぽん', rule: { kana: 'ほん', cls: 'hb' } },
  { counter: '枚', reading: 'まい', counts: L('flat things — paper, tickets, plates, shirts', 'vật mỏng, phẳng: giấy, vé, đĩa, áo sơ mi'), rule: { kana: 'まい', cls: 'none' } },
  { counter: '匹', reading: 'ひき', counts: L('small and medium animals — cats, dogs, fish, insects', 'động vật nhỏ và vừa: mèo, chó, cá, côn trùng'), notes: 'いっぴき・さんびき・ろっぴき', rule: { kana: 'ひき', cls: 'hb' } },
  { counter: '頭', reading: 'とう', counts: L('large animals — horses, cows, elephants', 'động vật lớn: ngựa, bò, voi'), rule: { kana: 'とう', cls: 't' } },
  { counter: '羽', reading: 'わ', counts: L('birds — and, famously, rabbits', 'chim, và cả thỏ'), notes: L('ろくわ・はちわ, but ろっぱ・はっぱ are common too', 'ろくわ・はちわ, nhưng ろっぱ・はっぱ cũng rất phổ biến'), rule: { kana: 'わ', cls: 'none' } },
  { counter: '冊', reading: 'さつ', counts: L('books, magazines, notebooks', 'sách, tạp chí, vở'), notes: 'いっさつ・はっさつ', rule: { kana: 'さつ', cls: 's' } },
  { counter: '台', reading: 'だい', counts: L('machines, vehicles, instruments', 'máy móc, xe cộ, nhạc cụ'), rule: { kana: 'だい', cls: 'none' } },
  { counter: '人', reading: 'にん', counts: L('people', 'người'), notes: L('ひとり・ふたり, then さんにん…', 'ひとり・ふたり, rồi さんにん…'), rule: { kana: 'にん', cls: 'none', four: 'よ', special: { 1: 'ひとり', 2: 'ふたり' } } },
  { counter: '歳', reading: 'さい', counts: L('years of age', 'tuổi'), notes: L('いっさい・はっさい — and 二十歳（はたち）', 'いっさい・はっさい, riêng 20 tuổi là 二十歳（はたち）'), rule: { kana: 'さい', cls: 's', special: { 20: 'はたち' } } },
  { counter: '回', reading: 'かい', counts: L('times, occurrences', 'số lần, lượt'), notes: 'いっかい・はっかい', rule: { kana: 'かい', cls: 'k' } },
  { counter: '階', reading: 'かい', counts: L('floors of a building', 'tầng nhà'), notes: L('さんがい is common for 3F', 'tầng 3 thường đọc là さんがい'), rule: { kana: 'かい', cls: 'k', special: { 3: 'さんがい' } } },
  { counter: '分', reading: 'ふん', counts: L('minutes', 'phút'), notes: 'いっぷん・さんぷん・じゅっぷん', rule: { kana: 'ふん', cls: 'hp' } },
  { counter: '時', reading: 'じ', counts: L("o'clock", 'giờ (thời điểm)'), notes: 'よじ (4), しちじ (7), くじ (9)' },
  { counter: '時間', reading: 'じかん', counts: L('hours (duration)', 'tiếng (khoảng thời gian)'), rule: { kana: 'じかん', cls: 'none', four: 'よ', nine: 'く' } },
  { counter: '日', reading: 'にち', counts: L('days and dates', 'ngày (số ngày và ngày trong tháng)'), notes: L('ついたち…とおか are special (see below)', 'ついたち…とおか là cách đọc đặc biệt (xem bên dưới)') },
  { counter: '月', reading: 'がつ・つき', counts: L('calendar months (がつ) / month counts (〜か月 かげつ)', 'tháng trong năm (がつ) / số tháng (〜か月 かげつ)') },
  { counter: '年', reading: 'ねん', counts: L('years, school grades', 'năm, năm học'), notes: 'よねん (4)', rule: { kana: 'ねん', cls: 'none', four: 'よ' } },
]

const COMMON: CounterRow[] = [
  { counter: '円', reading: 'えん', counts: L('Japanese yen', 'tiền yên Nhật'), rule: { kana: 'えん', cls: 'none', four: 'よ' } },
  { counter: '箇所', reading: 'かしょ', counts: L('places, spots, locations', 'nơi, chỗ, địa điểm'), rule: { kana: 'かしょ', cls: 'k' } },
  { counter: '缶', reading: 'かん', counts: L('cans', 'lon, hộp thiếc'), rule: { kana: 'かん', cls: 'k' } },
  { counter: '巻', reading: 'かん', counts: L('volumes in a book series', 'tập, quyển (trong bộ sách)'), rule: { kana: 'かん', cls: 'k' } },
  { counter: '曲', reading: 'きょく', counts: L('songs', 'bài hát, bản nhạc'), rule: { kana: 'きょく', cls: 'k' } },
  { counter: '切れ', reading: 'きれ', counts: L('slices — sashimi, meat, cake', 'lát, miếng: sashimi, thịt, bánh') },
  { counter: '口', reading: 'くち', counts: L('bites, sips', 'miếng ăn, ngụm uống') },
  { counter: '組', reading: 'くみ', counts: L('pairs, sets, groups; school classes', 'đôi, bộ, nhóm; lớp học') },
  { counter: '件', reading: 'けん', counts: L('matters, cases, incidents', 'sự việc, vụ việc, trường hợp'), rule: { kana: 'けん', cls: 'k' } },
  { counter: '軒', reading: 'けん', counts: L('houses, shops, restaurants', 'ngôi nhà, cửa hàng, quán ăn'), rule: { kana: 'けん', cls: 'k' } },
  { counter: '語', reading: 'ご', counts: L('words', 'từ'), rule: { kana: 'ご', cls: 'none' } },
  { counter: '校', reading: 'こう', counts: L('schools', 'trường học'), rule: { kana: 'こう', cls: 'k' } },
  { counter: '皿', reading: 'さら', counts: L('plates of food', 'đĩa thức ăn') },
  { counter: '試合', reading: 'しあい', counts: L('games, matches (sports)', 'trận đấu (thể thao)'), rule: { kana: 'しあい', cls: 's' } },
  { counter: '社', reading: 'しゃ', counts: L('companies; shrines', 'công ty; đền thờ'), rule: { kana: 'しゃ', cls: 's' } },
  { counter: '種類', reading: 'しゅるい', counts: L('kinds, varieties, types', 'loại, chủng loại'), rule: { kana: 'しゅるい', cls: 's' } },
  { counter: '週', reading: 'しゅう', counts: L('weeks', 'tuần'), rule: { kana: 'しゅう', cls: 's' } },
  { counter: '周', reading: 'しゅう', counts: L('laps, circuits', 'vòng (chạy, quay)'), rule: { kana: 'しゅう', cls: 's' } },
  { counter: '色', reading: 'しょく', counts: L('colors', 'màu sắc'), rule: { kana: 'しょく', cls: 's' } },
  { counter: '席', reading: 'せき', counts: L('seats', 'chỗ ngồi'), rule: { kana: 'せき', cls: 's' } },
  { counter: '戦', reading: 'せん', counts: L('battles, matches, rounds', 'trận chiến, trận đấu, hiệp'), rule: { kana: 'せん', cls: 's' } },
  { counter: '足', reading: 'そく', counts: L('pairs of footwear — shoes, socks', 'đôi giày, dép, tất'), rule: { kana: 'そく', cls: 's' } },
  { counter: '束', reading: 'たば', counts: L('bundles', 'bó, chùm') },
  { counter: '玉', reading: 'たま', counts: L('round things — balls of yarn, pachinko balls', 'vật tròn: cuộn len, bi pachinko') },
  { counter: '段', reading: 'だん', counts: L('steps, shelves, layers; martial-arts ranks', 'bậc, tầng kệ, lớp; đẳng (võ thuật)'), rule: { kana: 'だん', cls: 'none' } },
  { counter: '着', reading: 'ちゃく', counts: L('outfits, articles of clothing', 'bộ quần áo, trang phục'), rule: { kana: 'ちゃく', cls: 't' } },
  { counter: '通', reading: 'つう', counts: L('letters, emails, documents', 'thư, email, giấy tờ'), rule: { kana: 'つう', cls: 't' } },
  { counter: '粒', reading: 'つぶ', counts: L('small round things — grains, beans, pills', 'hạt nhỏ, viên tròn: hạt cơm, đậu, viên thuốc') },
  { counter: '点', reading: 'てん', counts: L('points, scores; items, artworks', 'điểm số; món đồ, tác phẩm'), rule: { kana: 'てん', cls: 't' } },
  { counter: '度', reading: 'ど', counts: L('times; degrees (temperature, angles)', 'lần; độ (nhiệt độ, góc)'), rule: { kana: 'ど', cls: 'none' } },
  { counter: '杯', reading: 'はい', counts: L('cups and bowls of liquid — also squid, octopus, crabs', 'chén, cốc, bát chất lỏng; mực, bạch tuộc, cua'), notes: 'いっぱい・さんばい', rule: { kana: 'はい', cls: 'hb' } },
  { counter: '泊', reading: 'はく', counts: L('overnight stays', 'đêm nghỉ lại'), notes: 'いっぱく・さんぱく', rule: { kana: 'はく', cls: 'hp' } },
  { counter: '箱', reading: 'はこ', counts: L('boxes', 'hộp, thùng') },
  { counter: '発', reading: 'はつ', counts: L('shots, fireworks, punches', 'phát súng, pháo hoa, cú đấm'), rule: { kana: 'はつ', cls: 'hp' } },
  { counter: '番', reading: 'ばん', counts: L('order, turn, rank', 'số thứ tự, lượt, hạng'), rule: { kana: 'ばん', cls: 'none' } },
  { counter: '秒', reading: 'びょう', counts: L('seconds', 'giây'), rule: { kana: 'びょう', cls: 'none' } },
  { counter: '便', reading: 'びん', counts: L('flights, bus runs, deliveries', 'chuyến bay, chuyến xe, chuyến giao hàng'), rule: { kana: 'びん', cls: 'none' } },
  { counter: '袋', reading: 'ふくろ', counts: L('bags, sacks', 'túi, bao') },
  { counter: '部屋', reading: 'へや', counts: L('rooms', 'căn phòng') },
  { counter: '歩', reading: 'ほ', counts: L('steps (walking)', 'bước chân'), notes: 'いっぽ・さんぽ', rule: { kana: 'ほ', cls: 'hp' } },
  { counter: '名', reading: 'めい', counts: L('people (polite — reservations, headcounts)', 'người (lịch sự: đặt bàn, điểm danh)'), rule: { kana: 'めい', cls: 'none' } },
  { counter: '文字', reading: 'もじ', counts: L('letters, characters', 'chữ cái, ký tự'), rule: { kana: 'もじ', cls: 'none' } },
  { counter: '問', reading: 'もん', counts: L('questions, problems (tests)', 'câu hỏi, bài tập (đề thi)'), rule: { kana: 'もん', cls: 'none' } },
  { counter: '話', reading: 'わ', counts: L('episodes, stories', 'tập phim, câu chuyện'), rule: { kana: 'わ', cls: 'none' } },
]

/** The first ten dates of the month — all irregular. */
const DATES: [string, string][] = [
  ['一日', 'ついたち'],
  ['二日', 'ふつか'],
  ['三日', 'みっか'],
  ['四日', 'よっか'],
  ['五日', 'いつか'],
  ['六日', 'むいか'],
  ['七日', 'なのか'],
  ['八日', 'ようか'],
  ['九日', 'ここのか'],
  ['十日', 'とおか'],
]

/** Small labeled card for the "How Counters Work" grid. */
function HowCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </div>
      <div className="mt-2 space-y-2 text-sm leading-relaxed">{children}</div>
    </div>
  )
}

/** One example line inside a HowCard: Japanese phrase + gloss. */
function ExampleLine({ ja, en }: { ja: React.ReactNode; en: string }) {
  return (
    <div>
      <div lang="ja" className="text-base">
        {ja}
      </div>
      <div className="text-xs text-muted-foreground">{en}</div>
    </div>
  )
}

/** Counter table with per-row expandable generated counting sequences. */
function CounterTable({ rows, withNotes }: { rows: CounterRow[]; withNotes?: boolean }) {
  const [open, setOpen] = useState<string | null>(null)
  const cols = withNotes ? 5 : 4
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm', withNotes ? 'min-w-[42rem]' : 'min-w-[32rem]')}>
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="py-1.5 pr-3 font-medium">{L('Counter', 'Lượng từ')}</th>
            <th className="py-1.5 pr-3 font-medium">{L('Reading', 'Cách đọc')}</th>
            <th className="py-1.5 pr-3 font-medium">{L('Counts', 'Đếm gì')}</th>
            {withNotes && <th className="py-1.5 pr-3 font-medium">{L('Watch out', 'Lưu ý')}</th>}
            {/* relative: sr-only is position:absolute — without a positioned
                ancestor inside the scroll container it escapes the overflow
                clip and widens the page */}
            <th className="relative w-8 py-1.5 font-medium">
              <span className="sr-only">{L('Count from 1 to 100', 'Đếm từ 1 đến 100')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = row.counter + row.reading
            const isOpen = open === key
            return (
              <Fragment key={key}>
                <tr
                  className={cn(
                    'border-b border-border/60',
                    row.rule && 'cursor-pointer transition-colors duration-100 hover:bg-muted/50',
                    isOpen && 'border-b-0',
                  )}
                  onClick={() => row.rule && setOpen(isOpen ? null : key)}
                  title={row.rule ? L('Show the counting sequence', 'Xem dãy số đếm') : undefined}
                >
                  <td lang="ja" className="py-2 pr-3 text-lg">
                    {row.counter}
                  </td>
                  <td lang="ja" className="py-2 pr-3 text-muted-foreground">
                    {row.reading}
                  </td>
                  <td className="py-2 pr-3">{row.counts}</td>
                  {withNotes && (
                    <td lang="ja" className="py-2 pr-3 text-muted-foreground">
                      {row.notes}
                    </td>
                  )}
                  <td className="py-2">
                    {row.rule && (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={L(`Count with ${row.counter}`, `Đếm với ${row.counter}`)}
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpen(isOpen ? null : key)
                        }}
                        className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                      >
                        <ChevronDown
                          className={cn('size-4 transition-transform duration-100', isOpen && 'rotate-180')}
                        />
                      </button>
                    )}
                  </td>
                </tr>
                {isOpen && row.rule && (
                  <tr className="border-b border-border/60">
                    <td colSpan={cols} className="pb-3">
                      {/* CSS multicol: fills top-to-bottom first, then wraps
                          to the next column, and balances column heights —
                          vertical reading order with minimal height */}
                      <div className="columns-2 gap-x-4 rounded-md bg-muted/40 p-3 sm:columns-3 lg:columns-4">
                        {COUNT_SEQUENCE.map((n) => (
                          <div key={n} className="flex break-inside-avoid items-baseline gap-1.5 py-0.5">
                            <span className="w-7 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                              {n}
                            </span>
                            <span lang="ja">{countWith(row.rule!, n)}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function CounterCheatsheetPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/cheatsheet"
          className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors duration-100 hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {L('Cheatsheet', 'Tóm tắt')}
        </Link>
        <h1 className="text-2xl font-semibold">{L('Japanese Counters', 'Lượng từ tiếng Nhật')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            <>
              Japanese never counts bare — a number always pairs with a counter
              word matched to what&apos;s being counted, the way English says
              &ldquo;three <em>sheets</em> of paper&rdquo; — except in Japanese
              it&apos;s mandatory for everything. There are 350+ counters, but the
              ones below cover almost everything daily life throws at you.
            </>,
            <>
              Tiếng Nhật không đếm số trơn mà luôn ghép số với một lượng từ hợp
              với vật được đếm, giống như tiếng Việt nói &ldquo;ba <em>tờ</em>{' '}
              giấy&rdquo;, nhưng trong tiếng Nhật thì bắt buộc cho mọi thứ. Có hơn
              350 lượng từ, song các mục dưới đây đủ dùng cho hầu hết tình huống
              hằng ngày.
            </>,
          )}
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">{L('How Counters Work', 'Cách dùng lượng từ')}</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <HowCard title={L('In a sentence', 'Trong câu')}>
            <ExampleLine
              ja={<>タイヤを<span className="font-semibold">三本</span>買った</>}
              en={L(
                'number + counter before the verb — “I bought three tires”',
                'số + lượng từ trước động từ: “Tôi đã mua ba chiếc lốp”',
              )}
            />
            <ExampleLine
              ja={<><span className="font-semibold">五匹の</span>犬がやって来た</>}
              en={L(
                'or attach to the noun with の — “five dogs showed up”',
                'hoặc nối với danh từ bằng の: “năm con chó đã đến”',
              )}
            />
          </HowCard>
          <HowCard title={L('Asking how many', 'Hỏi số lượng')}>
            <ExampleLine
              ja={<><span className="font-semibold">何</span>本・<span className="font-semibold">何</span>枚・<span className="font-semibold">何</span>人</>}
              en={L(
                '何 + the counter — なんぼん・なんまい・なんにん',
                '何 + lượng từ: なんぼん・なんまい・なんにん',
              )}
            />
            <ExampleLine ja="いくつ" en={L('when no counter comes to mind', 'khi chưa nhớ ra lượng từ')} />
          </HowCard>
          <HowCard title={L('Counter unknown?', 'Không nhớ lượng từ?')}>
            <ExampleLine
              ja={<>りんご<span className="font-semibold">三つ</span>・りんご<span className="font-semibold">三個</span></>}
              en={L(
                "〜つ and 個 count almost anything — you'll be understood",
                '〜つ và 個 đếm được hầu hết mọi thứ, người nghe vẫn hiểu',
              )}
            />
          </HowCard>
        </div>
        <div className="mt-3 space-y-2">
          <FeedbackAccordion title={L('Trivia: two number systems share the work', 'Bên lề: hai hệ số đếm cùng hoạt động')}>
            <div className="space-y-2 text-sm leading-relaxed">
              {L(
                <>
                  <p>
                    Most counters use the Chinese-origin numbers (
                    <span lang="ja">いち・に・さん…</span>), with three readings
                    avoided for sounding like unlucky words: 4 is{' '}
                    <span lang="ja">よん</span> (not し, &ldquo;death&rdquo;), 7 is{' '}
                    <span lang="ja">なな</span> (not しち), 9 is{' '}
                    <span lang="ja">きゅう</span> (not く, &ldquo;suffering&rdquo;).
                  </p>
                  <p>
                    The native-Japanese numbers (<span lang="ja">ひとつ・ふたつ…</span>)
                    survive in the universal <span lang="ja">〜つ</span> counter and
                    in fossils like <span lang="ja">ひとり・ふたり</span> (people)
                    and the first ten dates of the month. Loanword counters (
                    <span lang="ja">セット・ページ</span>) even accept English
                    numbers: <span lang="ja">ワンセット・ツーセット</span>.
                  </p>
                  <p>
                    Sometimes the two systems split one word&apos;s nuance —{' '}
                    <span lang="ja">五匹の犬が…</span> reads as one specific group
                    of five, while <span lang="ja">犬が五匹…</span> just counts how
                    many came.
                  </p>
                </>,
                <>
                  <p>
                    Hầu hết lượng từ dùng số đếm gốc Hán (
                    <span lang="ja">いち・に・さん…</span>), tránh ba cách đọc nghe
                    giống từ xui xẻo: số 4 đọc <span lang="ja">よん</span> (tránh し,
                    &ldquo;tử&rdquo;), số 7 đọc <span lang="ja">なな</span> (tránh
                    しち), số 9 đọc <span lang="ja">きゅう</span> (tránh く,
                    &ldquo;khổ&rdquo;).
                  </p>
                  <p>
                    Hệ số thuần Nhật (<span lang="ja">ひとつ・ふたつ…</span>) còn lưu
                    lại trong lượng từ đa năng <span lang="ja">〜つ</span> và các dạng
                    cố định như <span lang="ja">ひとり・ふたり</span> (người) hay 10
                    ngày đầu tháng. Lượng từ gốc ngoại lai (
                    <span lang="ja">セット・ページ</span>) còn đi được với số tiếng
                    Anh: <span lang="ja">ワンセット・ツーセット</span>.
                  </p>
                  <p>
                    Đôi khi vị trí của cụm số tách hai sắc thái khác nhau:{' '}
                    <span lang="ja">五匹の犬が…</span> nhấn vào một nhóm năm con cụ
                    thể, còn <span lang="ja">犬が五匹…</span> chỉ nêu số lượng.
                  </p>
                </>,
              )}
            </div>
          </FeedbackAccordion>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">{L('Learn These Two First', 'Học hai lượng từ này trước')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            <>
              <span lang="ja">〜つ</span> counts just about anything — objects,
              abstract ideas, children&apos;s ages — with native-Japanese numbers.
              Its sibling <span lang="ja">個（こ）</span> counts anything with a
              distinct shape (<span lang="ja">いっこ・ろっこ・じゅっこ</span>).
            </>,
            <>
              <span lang="ja">〜つ</span> đếm được hầu như mọi thứ (đồ vật, khái
              niệm trừu tượng, tuổi trẻ nhỏ) bằng số thuần Nhật. Người anh em{' '}
              <span lang="ja">個（こ）</span> đếm mọi vật có hình khối rõ ràng (
              <span lang="ja">いっこ・ろっこ・じゅっこ</span>).
            </>,
          )}
        </p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <tbody>
              <tr className="border-b text-left text-xs text-muted-foreground">
                {TSU_SERIES.map(([k]) => (
                  <th key={k} lang="ja" className="py-1.5 pr-3 font-medium">
                    {k}
                  </th>
                ))}
              </tr>
              <tr>
                {TSU_SERIES.map(([k, r]) => (
                  <td key={k} lang="ja" className="py-2 pr-3">
                    {r}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">{L('Must-Know Counters', 'Lượng từ thiết yếu')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            "These handle people, animals, objects, time, and dates — the core set worth memorizing outright. Click a row to see its counting sequence, generated from the counter's sound-change rule.",
            'Nhóm này dùng để đếm người, con vật, đồ vật, thời gian và ngày tháng, rất đáng học thuộc. Bấm vào từng hàng để xem dãy số đếm theo quy tắc biến âm.',
          )}
        </p>
        <div className="mt-2">
          <CounterTable rows={MUST_KNOW} withNotes />
        </div>
      </section>

      <div className="rounded-lg border border-foreground/40 bg-muted/50 px-3.5 py-3 text-sm">
        <p className="font-medium">
          {L('Sound changes — the same few patterns everywhere', 'Biến âm theo vài quy tắc lặp lại')}
        </p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
          {L(
            <>
              <li>
                Most h-row counters (<span lang="ja">本・匹・杯</span>): 1, 6, 8, 10
                harden to p (<span lang="ja">いっぽん・ろっぴき・はっぱい・じゅっぽん</span>),
                3 and <span lang="ja">何</span> soften to b (<span lang="ja">さんぼん・なんびき</span>).
              </li>
              <li>
                A few h-row counters never take b — always p after ん or っ (
                <span lang="ja">分・泊・歩</span>: <span lang="ja">さんぷん・よんぷん・さんぱく・さんぽ</span>).
              </li>
              <li>
                Counters starting with k, s, or t (<span lang="ja">回・個・歳・冊</span>):
                1, 8, and 10 double the consonant — k-row counters double on 6 too
                (<span lang="ja">いっかい・ろっかい・はっこ・じゅっさい</span>).
              </li>
              <li>
                Age 20 is its own word: <span lang="ja">二十歳（はたち）</span>.
              </li>
            </>,
            <>
              <li>
                Phần lớn lượng từ hàng h (<span lang="ja">本・匹・杯</span>): 1, 6, 8,
                10 chuyển thành p (<span lang="ja">いっぽん・ろっぴき・はっぱい・じゅっぽん</span>),
                3 và <span lang="ja">何</span> chuyển thành b (<span lang="ja">さんぼん・なんびき</span>).
              </li>
              <li>
                Một số lượng từ hàng h không bao giờ đổi sang b, luôn dùng p sau ん
                hoặc っ (<span lang="ja">分・泊・歩</span>: <span lang="ja">さんぷん・よんぷん・さんぱく・さんぽ</span>).
              </li>
              <li>
                Lượng từ bắt đầu bằng k, s hoặc t (<span lang="ja">回・個・歳・冊</span>):
                1, 8 và 10 gấp đôi phụ âm; riêng hàng k gấp đôi ở cả số 6 (
                <span lang="ja">いっかい・ろっかい・はっこ・じゅっさい</span>).
              </li>
              <li>
                20 tuổi có cách đọc riêng: <span lang="ja">二十歳（はたち）</span>.
              </li>
            </>,
          )}
        </ul>
        <p className="mt-2 font-medium">
          {L('Dates 1st–10th are all irregular', 'Từ mùng 1 đến mùng 10 đều bất quy tắc')}
        </p>
        <p lang="ja" className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 leading-relaxed">
          {DATES.map(([k, r]) => (
            <span key={k} className="whitespace-nowrap">
              <R k={k} r={r} />
            </span>
          ))}
        </p>
      </div>

      <section>
        <h2 className="text-lg font-semibold">{L('Common Counters', 'Lượng từ thông dụng')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            <>
              The next tier — you&apos;ll meet these constantly in shops,
              restaurants, travel, and media. Rows without an arrow prefer
              native counting (<span lang="ja">ひと口・ふた切れ</span>) or calendar
              readings, so no sequence is generated for them.
            </>,
            <>
              Nhóm kế tiếp, gặp rất thường xuyên khi mua sắm, ăn uống, đi lại và
              xem truyền thông. Các hàng không có mũi tên thường dùng cách đếm
              thuần Nhật (<span lang="ja">ひと口・ふた切れ</span>) hoặc lịch riêng
              nên không tạo dãy số tự động.
            </>,
          )}
        </p>
        <div className="mt-2">
          <CounterTable rows={COMMON} />
        </div>
      </section>

      <p className="text-xs text-muted-foreground">
        {L(
          <>
            Based on Tofugu&apos;s{' '}
            <a
              href="https://www.tofugu.com/japanese/japanese-counters-guide/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-baseline gap-0.5 text-primary underline-offset-2 hover:underline"
            >
              counters guide
              <ExternalLink className="size-3 self-center" />
            </a>{' '}
            and{' '}
            <a
              href="https://www.tofugu.com/japanese/japanese-counters-list/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-baseline gap-0.5 text-primary underline-offset-2 hover:underline"
            >
              list of 350 Japanese counters
              <ExternalLink className="size-3 self-center" />
            </a>{' '}
            — the full list covers the rare and loanword counters too.
          </>,
          <>
            Dựa trên{' '}
            <a
              href="https://www.tofugu.com/japanese/japanese-counters-guide/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-baseline gap-0.5 text-primary underline-offset-2 hover:underline"
            >
              hướng dẫn lượng từ
              <ExternalLink className="size-3 self-center" />
            </a>{' '}
            và{' '}
            <a
              href="https://www.tofugu.com/japanese/japanese-counters-list/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-baseline gap-0.5 text-primary underline-offset-2 hover:underline"
            >
              danh sách 350 lượng từ tiếng Nhật
              <ExternalLink className="size-3 self-center" />
            </a>{' '}
            của Tofugu (bản đầy đủ có cả lượng từ hiếm và gốc ngoại lai).
          </>,
        )}
      </p>
    </div>
  )
}
