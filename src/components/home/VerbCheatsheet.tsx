import { startTransition, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Eye, Lightbulb, Repeat } from 'lucide-react'
import { ConjugationGuide } from '@/components/home/ConjugationGuide'
import { L } from '@/lib/lang'
import { cn } from '@/lib/utils'

/**
 * The homepage verb-type cheatsheet: what the three types are, how to spot
 * them, and how each conjugates — compact enough to recall by skimming.
 * Static content by design (these facts never change with the dataset);
 * the full 23-form tables live on the verb detail pages.
 */

/** One ruby pair — the cheatsheet is full of them. */
function R({ k, r }: { k: string; r: string }) {
  return (
    <ruby>
      {k}
      <rt>{r}</rt>
    </ruby>
  )
}

/** Per-card accent (kanji badge + label tint) so the three types scan apart. */
const ACCENTS = {
  godan: 'bg-foreground text-background',
  ichidan: 'border-2 border-foreground',
  irregular: 'border-2 border-dashed border-foreground',
} as const

function Card({
  accent,
  glyph,
  title,
  tag,
  children,
}: {
  accent: keyof typeof ACCENTS
  glyph: string
  title: string
  tag: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center gap-2.5">
        <span
          lang="ja"
          aria-hidden
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-md text-lg font-bold',
            ACCENTS[accent],
          )}
        >
          {glyph}
        </span>
        <div className="min-w-0">
          <h3 className="text-base leading-tight font-bold">{title}</h3>
          <span lang="ja" className="text-xs text-muted-foreground">
            {tag}
          </span>
        </div>
      </div>
      {/* separators + breathing room between What / Spot It / Conjugate */}
      <div className="mt-4 divide-y divide-border/60 text-sm [&>*]:py-3.5 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
        {children}
      </div>
    </div>
  )
}

const SECTION_ICONS = {
  what: Lightbulb,
  spot: Eye,
  conjugate: Repeat,
} as const

function Row({
  icon,
  label,
  children,
}: {
  icon: keyof typeof SECTION_ICONS
  label: string
  children: React.ReactNode
}) {
  const Icon = SECTION_ICONS[icon]
  return (
    <div>
      <div className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3" />
        {label}
      </div>
      <div className="mt-1 leading-relaxed">{children}</div>
    </div>
  )
}

/** One aligned "form → result" line — far more skimmable than ・-chains. */
function Formula({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-16 shrink-0 text-xs text-muted-foreground">{label}</span>
      <span lang="ja">{children}</span>
    </div>
  )
}

/** [form, godan 書く, ichidan 食べる, する, 来る] — readings inline as ruby. */
const TABLE: [string, React.ReactNode, React.ReactNode, React.ReactNode, React.ReactNode][] = [
  [
    L('ます (polite)', 'ます (lịch sự)'),
    <span lang="ja" key="g"><R k="書" r="か" />きます</span>,
    <span lang="ja" key="i"><R k="食" r="た" />べます</span>,
    <span lang="ja" key="s">します</span>,
    <span lang="ja" key="k"><R k="来" r="き" />ます</span>,
  ],
  [
    L('ない (negative)', 'ない (phủ định)'),
    <span lang="ja" key="g"><R k="書" r="か" />かない</span>,
    <span lang="ja" key="i"><R k="食" r="た" />べない</span>,
    <span lang="ja" key="s">しない</span>,
    <span lang="ja" key="k"><R k="来" r="こ" />ない</span>,
  ],
  [
    L('て (te form)', 'て (thể て)'),
    <span lang="ja" key="g"><R k="書" r="か" />いて</span>,
    <span lang="ja" key="i"><R k="食" r="た" />べて</span>,
    <span lang="ja" key="s">して</span>,
    <span lang="ja" key="k"><R k="来" r="き" />て</span>,
  ],
  [
    L('た (past)', 'た (quá khứ)'),
    <span lang="ja" key="g"><R k="書" r="か" />いた</span>,
    <span lang="ja" key="i"><R k="食" r="た" />べた</span>,
    <span lang="ja" key="s">した</span>,
    <span lang="ja" key="k"><R k="来" r="き" />た</span>,
  ],
  [
    L('Potential', 'Khả năng'),
    <span lang="ja" key="g"><R k="書" r="か" />ける</span>,
    <span lang="ja" key="i"><R k="食" r="た" />べられる</span>,
    <span lang="ja" key="s">できる</span>,
    <span lang="ja" key="k"><R k="来" r="こ" />られる</span>,
  ],
]

/** Common いる/える-sounding verbs that are secretly godan. */
const TRAPS: [string, string][] = [
  ['帰る', 'かえる'],
  ['走る', 'はしる'],
  ['入る', 'はいる'],
  ['要る', 'いる'],
  ['切る', 'きる'],
  ['知る', 'しる'],
  ['喋る', 'しゃべる'],
  ['減る', 'へる'],
  ['焦る', 'あせる'],
  ['限る', 'かぎる'],
  ['蹴る', 'ける'],
  ['滑る', 'すべる'],
]

export function VerbCheatsheet() {
  // The 23-row conjugation guide (its own SVG-heavy accordion) sits well below
  // the fold, so it needn't be in the first-paint commit. Mount it in a
  // post-paint transition (decision 59's pattern): the guide lands non-urgently
  // a frame later — invisible below the fold — trimming the cold mount's worst
  // task and first paint. The above-fold ruby cards stay in the initial commit.
  const [showGuide, setShowGuide] = useState(false)
  useEffect(() => {
    startTransition(() => setShowGuide(true))
  }, [])

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">
          {L('Verb Types at a Glance', 'Tổng quan các nhóm động từ')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            'Every Japanese verb is one of three types, and the type decides every conjugation. Spot the type in this order:',
            'Mỗi động từ tiếng Nhật thuộc một trong ba nhóm, và nhóm quyết định toàn bộ cách chia. Nhận biết theo thứ tự sau:',
          )}
        </p>
        <ol className="mt-2 flex flex-col gap-1.5 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5">
          {(
            [
              [L(<span key="1">する or <span lang="ja">来る</span>?</span>, <span key="1">する hay <span lang="ja">来る</span>?</span>), L('irregular', 'bất quy tắc')],
              [L(<span key="2"><span lang="ja">る</span> after an i/e sound?</span>, <span key="2"><span lang="ja">る</span> sau âm i/e?</span>), 'ichidan'],
              [L(<span key="3">everything else</span>, <span key="3">còn lại</span>), 'godan'],
            ] as const
          ).map(([q, a], i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                {i + 1}
              </span>
              <span>
                {q} <span className="text-muted-foreground">→</span>{' '}
                <span className="font-semibold">{a}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card accent="godan" glyph="五" title="Godan" tag={L('五段 ・ u-verbs ・ ~70% of all verbs', '五段 ・ nhóm 1 ・ ~70% động từ')}>
          <Row icon="what" label={L('What', 'Khái niệm')}>
            {L(
              <>
                The last kana slides across the five vowel rows — that slide{' '}
                <em>is</em> the conjugation.
              </>,
              <>
                Chữ kana cuối dịch chuyển qua năm hàng nguyên âm, sự dịch chuyển
                đó <em>chính là</em> cách chia.
              </>,
            )}
          </Row>
          <Row icon="spot" label={L('Spot it', 'Nhận biết')}>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                {L(
                  <>
                    Doesn&apos;t end in <span lang="ja">る</span>:{' '}
                  </>,
                  <>
                    Không kết thúc bằng <span lang="ja">る</span>:{' '}
                  </>,
                )}
                <span lang="ja"><R k="書" r="か" />く・<R k="飲" r="の" />む・<R k="話" r="はな" />す</span>
              </li>
              <li>
                {L(
                  <>
                    Or <span lang="ja">る</span> after an a/u/o sound:{' '}
                  </>,
                  <>
                    Hoặc <span lang="ja">る</span> sau âm a/u/o:{' '}
                  </>,
                )}
                <span lang="ja"><R k="分" r="わ" />かる・<R k="乗" r="の" />る</span>
              </li>
            </ul>
          </Row>
          <Row icon="conjugate" label={L('Conjugate — slide, then attach', 'Cách chia: đổi hàng rồi ghép')}>
            <div className="space-y-1">
              <Formula label="ない"><R k="書" r="か" />か + ない</Formula>
              <Formula label="ます"><R k="書" r="か" />き + ます</Formula>
              <Formula label={L('Potential', 'Khả năng')}><R k="書" r="か" />け + る</Formula>
              <Formula label={L('Volitional', 'Ý định')}><R k="書" r="か" />こ + う</Formula>
              <Formula label="て / た">く→いて ・ ぐ→いで ・ す→して</Formula>
              <Formula label="">う つ る→って ・ ぬ ぶ む→んで</Formula>
              <Formula label={L('Exception', 'Ngoại lệ')}><R k="行" r="い" />く → <R k="行" r="い" />って</Formula>
            </div>
          </Row>
        </Card>

        <Card accent="ichidan" glyph="一" title="Ichidan" tag={L('一段 ・ ru-verbs', '一段 ・ nhóm 2')}>
          <Row icon="what" label={L('What', 'Khái niệm')}>
            {L(
              'One step: the stem never changes. Conjugate one and you can conjugate them all.',
              'Một bước: phần thân không đổi. Chia được một từ là chia được tất cả.',
            )}
          </Row>
          <Row icon="spot" label={L('Spot it', 'Nhận biết')}>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                {L(
                  <>
                    Ends in <span lang="ja">る</span> after an i/e sound:{' '}
                  </>,
                  <>
                    Kết thúc bằng <span lang="ja">る</span> sau âm i/e:{' '}
                  </>,
                )}
                <span lang="ja"><R k="食" r="た" />べる・<R k="見" r="み" />る・<R k="起" r="お" />きる・<R k="寝" r="ね" />る</span>
              </li>
            </ul>
          </Row>
          <Row icon="conjugate" label={L('Conjugate — drop る, attach', 'Cách chia: bỏ る rồi ghép')}>
            <div className="space-y-1">
              <Formula label="ない"><R k="食" r="た" />べ + ない</Formula>
              <Formula label="ます"><R k="食" r="た" />べ + ます</Formula>
              <Formula label="て"><R k="食" r="た" />べ + て</Formula>
              <Formula label={L('Potential', 'Khả năng')}><R k="食" r="た" />べ + られる</Formula>
              <Formula label={L('Volitional', 'Ý định')}><R k="食" r="た" />べ + よう</Formula>
            </div>
          </Row>
        </Card>

        <Card accent="irregular" glyph="不" title={L('Irregular', 'Bất quy tắc')} tag={L('する ・ 来る — just these two', 'する ・ 来る (chỉ hai từ này)')}>
          <Row icon="what" label={L('What', 'Khái niệm')}>
            {L(
              <>
                Memorize both. Noun+<span lang="ja">する</span> compounds (
                <span lang="ja"><R k="勉強" r="べんきょう" />する</span>) conjugate
                exactly like <span lang="ja">する</span>.
              </>,
              <>
                Học thuộc cả hai. Từ ghép danh từ+<span lang="ja">する</span> (
                <span lang="ja"><R k="勉強" r="べんきょう" />する</span>) chia giống
                hệt <span lang="ja">する</span>.
              </>,
            )}
          </Row>
          <Row icon="conjugate" label="する">
            <div className="space-y-1">
              <Formula label="ない・ます">しない ・ します</Formula>
              <Formula label="て・た">して ・ した</Formula>
              <Formula label={L('Potential', 'Khả năng')}>
                {L('できる (its own word)', 'できる (từ riêng)')}
              </Formula>
            </div>
          </Row>
          <Row icon="conjugate" label={L("来る — reading changes, kanji doesn't", '来る: đổi âm đọc, giữ nguyên kanji')}>
            <div className="space-y-1">
              <Formula label="ない"><R k="来" r="こ" />ない</Formula>
              <Formula label="ます・て"><R k="来" r="き" />ます ・ <R k="来" r="き" />て</Formula>
              <Formula label={L('Potential', 'Khả năng')}><R k="来" r="こ" />られる</Formula>
            </div>
          </Row>
        </Card>
      </div>

      <div className="rounded-lg border border-foreground/40 bg-muted/50 px-3.5 py-3 text-sm">
        <p className="font-medium">
          {L('The る trap — ichidan lookalikes that are godan', 'Bẫy る: từ giống ichidan nhưng thực ra là godan')}
        </p>
        {/* flex-wrap, not separators-in-nowrap-spans: adjacent nowrap spans
            with no space between them form one unbreakable run on phones */}
        <p lang="ja" className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 leading-relaxed">
          {TRAPS.map(([k, r]) => (
            <span key={k} className="whitespace-nowrap">
              <R k={k} r={r} />
            </span>
          ))}
        </p>
        <p className="mt-1.5 text-muted-foreground">
          {L(
            <>
              Test with the ない form: <span lang="ja"><R k="帰" r="かえ" />る → <R k="帰" r="かえ" />らない</span>{' '}
              (godan) but <span lang="ja"><R k="変" r="か" />える → <R k="変" r="か" />えない</span> (ichidan).
            </>,
            <>
              Thử bằng thể ない: <span lang="ja"><R k="帰" r="かえ" />る → <R k="帰" r="かえ" />らない</span>{' '}
              (godan), còn <span lang="ja"><R k="変" r="か" />える → <R k="変" r="か" />えない</span> (ichidan).
            </>,
          )}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-1.5 pr-3 font-medium">{L('Form', 'Thể')}</th>
              <th className="py-1.5 pr-3 font-medium">
                Godan <span lang="ja"><R k="書" r="か" />く</span>
              </th>
              <th className="py-1.5 pr-3 font-medium">
                Ichidan <span lang="ja"><R k="食" r="た" />べる</span>
              </th>
              <th className="py-1.5 pr-3 font-medium">する</th>
              <th className="py-1.5 font-medium">
                <span lang="ja"><R k="来" r="く" />る</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {TABLE.map(([form, godan, ichidan, suru, kuru]) => (
              <tr key={form} className="border-b border-border/60">
                <td className="py-2 pr-3 text-muted-foreground">{form}</td>
                <td className="py-2 pr-3 text-base">{godan}</td>
                <td className="py-2 pr-3 text-base">{ichidan}</td>
                <td className="py-2 pr-3 text-base">{suru}</td>
                <td className="py-2 text-base">{kuru}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showGuide && <ConjugationGuide />}

      <p className="text-xs text-muted-foreground">
        {L(
          <>
            Every verb&apos;s detail page has the full 23-form table with
            &ldquo;how it&apos;s built&rdquo; rule cards —{' '}
            <Link to="/verbs" className="text-primary underline-offset-2 hover:underline">
              browse the verbs
            </Link>{' '}
            or{' '}
            <Link to="/quiz" className="text-primary underline-offset-2 hover:underline">
              drill these in the quiz
            </Link>
            .
          </>,
          <>
            Trang chi tiết của mỗi động từ có bảng đủ 23 thể kèm thẻ quy tắc:{' '}
            <Link to="/verbs" className="text-primary underline-offset-2 hover:underline">
              xem danh sách động từ
            </Link>{' '}
            hoặc{' '}
            <Link to="/quiz" className="text-primary underline-offset-2 hover:underline">
              luyện tập ngay
            </Link>
            .
          </>,
        )}
      </p>
    </section>
  )
}
