import { memo, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { GlossToggle } from '@/components/course/GlossToggle'
import { RubyPair } from '@/components/course/ReadingFurigana'
import { BackButton } from '@/components/layout/BackButton'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SearchBox } from '@/components/verbs/SearchBox'
import { foldVi, normalizeQuery } from '@/lib/data/search'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import type { TransitivityPattern, VerbTransitivityPair } from '@/lib/tori/types'
import { cn } from '@/lib/utils'

export interface TransitivityData {
  IRREGULAR_PATTERN_ID: string
  transitivityPatterns: TransitivityPattern[]
  verbPairs: VerbTransitivityPair[]
}

export function TransitivityView({ data }: { data: TransitivityData }) {
  const t = useT()
  const [search, setSearch] = useState('')
  const [activePattern, setActivePattern] = useState<string | null>(null)
  const query = foldVi(normalizeQuery(search))

  const matches = useMemo(() => {
    if (!query) return null
    return new Set(
      data.verbPairs
        .filter((p) => {
          const haystack = [
            p.transitive.kanji,
            p.transitive.kana,
            p.transitive.meaning.en,
            p.transitive.meaning.vi,
            p.intransitive.kanji,
            p.intransitive.kana,
            p.intransitive.meaning.en,
            p.intransitive.meaning.vi,
          ]
            .join(' ')
          return foldVi(haystack).includes(query)
        })
        .map((p) => p.id),
    )
  }, [data.verbPairs, query])

  const patternsToShow = useMemo(
    () =>
      activePattern
        ? data.transitivityPatterns.filter((pt) => pt.id === activePattern)
        : data.transitivityPatterns,
    [data.transitivityPatterns, activePattern],
  )

  const pairsByPattern = useMemo(() => {
    const map = new Map<string, VerbTransitivityPair[]>()
    for (const p of data.verbPairs) {
      if (matches && !matches.has(p.id)) continue
      const list = map.get(p.patternId)
      if (list) list.push(p)
      else map.set(p.patternId, [p])
    }
    return map
  }, [data.verbPairs, matches])

  const shownCount = useMemo(
    () =>
      patternsToShow.reduce((sum, pt) => sum + (pairsByPattern.get(pt.id)?.length ?? 0), 0),
    [patternsToShow, pairsByPattern],
  )

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <BackButton fallback="/reference" label={L('Reference', 'Tra cứu')} />
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold">
              <RubyPair kanji="自動詞と他動詞" kana="じどうしとたどうし" />
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {L(
                'Transitive and intransitive verb pairs — ending patterns, particles, and examples.',
                'Cặp tha động từ và tự động từ: quy tắc đuôi từ, trợ từ và ví dụ.',
              )}
            </p>
          </div>
          <GlossToggle />
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span lang="ja" className="text-lg font-semibold">
              他動詞
            </span>
            <Badge variant="outline" className="rounded-md font-mono text-xs">
              {L('Transitive', 'Tha động từ')} · <span lang="ja">を</span>
            </Badge>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {L(
              <>Someone performs an action on a direct object, marked with <span lang="ja">を</span>.</>,
              <>Ai đó tác động lên đối tượng trực tiếp, đi với <span lang="ja">を</span>.</>,
            )}
          </p>
          <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
            <RubyPair kanji="誰かが窓を開けました。" kana="だれかがまどをあけました。" className="font-medium" />
            <div className="mt-0.5 text-xs text-muted-foreground">
              {L('Someone opened the window.', 'Ai đó đã mở cửa sổ.')}
            </div>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span lang="ja" className="text-lg font-semibold">
              自動詞
            </span>
            <Badge variant="outline" className="rounded-md font-mono text-xs">
              {L('Intransitive', 'Tự động từ')} · <span lang="ja">が</span>
            </Badge>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {L(
              <>
                Describes a state or change happening on its own; the subject is marked with{' '}
                <span lang="ja">が</span>.
              </>,
              <>
                Diễn tả trạng thái hoặc biến đổi tự diễn ra; chủ thể đi với{' '}
                <span lang="ja">が</span>.
              </>,
            )}
          </p>
          <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
            <RubyPair kanji="窓が開いています。" kana="まどがあいています。" className="font-medium" />
            <div className="mt-0.5 text-xs text-muted-foreground">
              {L('The window is open.', 'Cửa sổ đang mở.')}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border bg-muted/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            {L(
              <>
                Chapter 19 Tie-In · <span lang="ja">てある</span> vs <span lang="ja">ている</span> vs{' '}
                <span lang="ja">ておく</span>
              </>,
              <>
                Liên hệ Bài 19 · <span lang="ja">てある</span> vs <span lang="ja">ている</span> vs{' '}
                <span lang="ja">ておく</span>
              </>,
            )}
          </h2>
          <EntityPreview target={{ kind: 'chapter', chapter: 19 }}>
            <Link
              to="/course/$chapter"
              params={{ chapter: '19' }}
              search={{ tab: 'grammar' }}
              className="text-xs text-primary underline-offset-2 hover:underline"
            >
              {L('Open Chapter 19 Grammar →', 'Mở ngữ pháp Bài 19 →')}
            </Link>
          </EntityPreview>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1 rounded-md border bg-card p-3 text-sm">
            <div lang="ja" className="font-semibold">
              他動詞 + てある
            </div>
            <RubyPair kanji="窓が開けてあります。" kana="まどがあけてあります。" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {L('Resulting state left intentionally by someone.', 'Trạng thái kết quả do ai đó chủ ý để lại.')}
            </p>
          </div>
          <div className="space-y-1 rounded-md border bg-card p-3 text-sm">
            <div lang="ja" className="font-semibold">
              自動詞 + ている
            </div>
            <RubyPair kanji="窓が開いています。" kana="まどがあいています。" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {L(
                'Current state observed without focusing on who did it.',
                'Trạng thái hiện tại được quan sát, không nhấn mạnh ai làm.',
              )}
            </p>
          </div>
          <div className="space-y-1 rounded-md border bg-card p-3 text-sm">
            <div lang="ja" className="font-semibold">
              他動詞 + ておく
            </div>
            <RubyPair kanji="窓を開けておきます。" kana="まどをあけておきます。" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {L(
                'Done in advance or kept that way for a later purpose.',
                'Làm trước hoặc giữ sẵn như vậy cho mục đích sau này.',
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{L('Ending Patterns', 'Mẫu đuôi từ')}</h2>
          {activePattern && (
            <Button variant="ghost" size="xs" onClick={() => setActivePattern(null)}>
              {L('Clear Filter', 'Xóa bộ lọc')}
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.transitivityPatterns.map((pt) => {
            const isIrregular = pt.id === data.IRREGULAR_PATTERN_ID
            const active = activePattern === pt.id
            const count = pairsByPattern.get(pt.id)?.length ?? 0
            return (
              <button
                key={pt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActivePattern(active ? null : pt.id)}
                className={cn(
                  'flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors duration-100',
                  active
                    ? 'border-primary/60 bg-primary/5'
                    : 'bg-card hover:bg-muted/40',
                )}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-sm font-semibold">
                    {isIrregular ? L('Irregular', 'Bất quy tắc') : pt.label}
                  </span>
                  <span className="text-xs text-muted-foreground">{count}</span>
                </div>
                {!isIrregular && (
                  <div className="text-[11px] text-muted-foreground">
                    {L(
                      <>Intrans. {pt.intransitiveEnding} ⇄ Trans. {pt.transitiveEnding}</>,
                      <>Tự đt. {pt.intransitiveEnding} ⇄ Tha đt. {pt.transitiveEnding}</>,
                    )}
                  </div>
                )}
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t(pt.description)}
                </p>
              </button>
            )
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={L('Search kanji, kana, or meaning…', 'Tìm kanji, kana hoặc nghĩa…')}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {L(`${shownCount} ${shownCount === 1 ? 'pair' : 'pairs'}`, `${shownCount} cặp`)}
        </p>
      </div>

      {shownCount === 0 ? (
        <div className="rounded-lg border py-10 text-center text-sm text-muted-foreground">
          {L('No matching verb pairs.', 'Không có cặp động từ phù hợp.')}
        </div>
      ) : (
        <div className="space-y-6">
          {patternsToShow.map((pt) => {
            const pairs = pairsByPattern.get(pt.id)
            if (!pairs || pairs.length === 0) return null
            const isIrregular = pt.id === data.IRREGULAR_PATTERN_ID
            return (
              <section key={pt.id} className="space-y-3">
                <div className="flex items-baseline justify-between gap-2 border-b pb-1.5">
                  <h3 className="font-mono text-sm font-semibold">
                    {isIrregular ? L('Irregular Pairs', 'Cặp bất quy tắc') : pt.label}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {L(`${pairs.length} ${pairs.length === 1 ? 'pair' : 'pairs'}`, `${pairs.length} cặp`)}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {pairs.map((pair) => (
                    <VerbPairCard key={pair.id} pair={pair} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

const VerbPairCard = memo(function VerbPairCard({ pair }: { pair: VerbTransitivityPair }) {
  const t = useT()
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card">
      <VerbHalfRow half={pair.transitive} tag={L('Transitive', 'Tha động từ')} particle="を" />
      <div className="border-t border-dashed" />
      <VerbHalfRow half={pair.intransitive} tag={L('Intransitive', 'Tự động từ')} particle="が" />
      {pair.note && (
        <div className="border-t bg-muted/30 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">{L('Note: ', 'Lưu ý: ')}</span>
          {t(pair.note)}
        </div>
      )}
    </article>
  )
})

function VerbHalfRow({
  half,
  tag,
  particle,
}: {
  half: VerbTransitivityPair['transitive']
  tag: string
  particle: string
}) {
  const t = useT()
  return (
    <div className="flex-1 space-y-2 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RubyPair kanji={half.kanji} kana={half.kana} className="text-lg font-semibold" />
        <Badge variant="outline" className="rounded-md font-mono text-[11px] font-normal">
          {tag} · <span lang="ja">{particle}</span>
        </Badge>
      </div>
      <div className="text-sm text-muted-foreground">{t(half.meaning)}</div>
      <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <RubyPair kanji={half.example.ja} kana={half.example.kana} className="leading-loose" />
        <div className="mt-0.5 text-xs text-muted-foreground">{t(half.example)}</div>
      </div>
    </div>
  )
}
