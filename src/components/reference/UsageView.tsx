import { memo, useMemo, useState } from 'react'
import { GlossToggle } from '@/components/course/GlossToggle'
import { RubyPair } from '@/components/course/ReadingFurigana'
import { BackButton } from '@/components/layout/BackButton'
import { Badge } from '@/components/ui/badge'
import { Chip } from '@/components/ui/chip'
import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { SearchBox } from '@/components/verbs/SearchBox'
import { foldVi, normalizeQuery } from '@/lib/data/search'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import type {
  AuxiliaryVerb,
  Bilingual,
  CollocationEntry,
  CollocationGroup,
  SynonymGroup,
  SynonymWord,
} from '@/lib/tori/types'

export interface UsageData {
  synonymGroups: SynonymGroup[]
  collocationGroups: CollocationGroup[]
  auxiliaryVerbs: AuxiliaryVerb[]
}

type Tab = 'synonyms' | 'particles' | 'auxiliary'

const SYNONYM_SHORT: Record<string, Bilingual> = {
  wear: { vi: 'Mặc, đội, đeo', en: 'Wear' },
  play: { vi: 'Chơi', en: 'Play' },
  'see-hear': { vi: 'Nhìn, nghe', en: 'See, Hear' },
  'know-understand': { vi: 'Biết, hiểu', en: 'Know, Understand' },
  'borrow-lend': { vi: 'Mượn, cho mượn', en: 'Borrow, Lend' },
  'teach-learn': { vi: 'Dạy, học', en: 'Teach, Learn' },
  'bring-take': { vi: 'Mang, dẫn đi', en: 'Bring, Take' },
  'say-speak': { vi: 'Nói', en: 'Say, Speak' },
  return: { vi: 'Về, quay lại', en: 'Return' },
  think: { vi: 'Nghĩ', en: 'Think' },
}

const PARTICLE_SHORT: Record<string, Bilingual> = {
  transport: { vi: 'Lên, xuống phương tiện', en: 'Vehicles' },
  'feelings-relationships': { vi: 'Cảm xúc, quan hệ', en: 'Feelings & People' },
  'motion-through-space': { vi: 'Đi qua nơi nào đó (を)', en: 'Moving Through (を)' },
  'phone-everyday': { vi: 'Điện thoại, sinh hoạt', en: 'Phone & Daily Life' },
}

const WEAR_QUICK: { part: Bilingual; verbs: string[] }[] = [
  { part: { vi: 'Thân trên, cả người (áo, váy liền)', en: 'Torso, whole body (shirt, dress)' }, verbs: ['着る'] },
  { part: { vi: 'Chân, dưới eo (quần, váy, giày, tất)', en: 'Legs, feet (pants, skirt, shoes, socks)' }, verbs: ['履く'] },
  { part: { vi: 'Đầu (mũ, nón)', en: 'Head (hat, cap)' }, verbs: ['被る'] },
  { part: { vi: 'Mắt (kính)', en: 'Eyes (glasses)' }, verbs: ['かける'] },
  { part: { vi: 'Cổ (khăn quàng)', en: 'Neck (scarf)' }, verbs: ['巻く'] },
  { part: { vi: 'Cà vạt, thắt lưng', en: 'Tie, belt' }, verbs: ['締める', 'する'] },
  { part: { vi: 'Tay, ngón tay (găng, nhẫn)', en: 'Hands, fingers (gloves, ring)' }, verbs: ['はめる', 'する'] },
  { part: { vi: 'Phụ kiện (khuyên tai, khẩu trang, đồng hồ)', en: 'Accessories (earrings, mask, watch)' }, verbs: ['つける', 'する'] },
  { part: { vi: 'Khoác hờ lên vai (áo ngoài)', en: 'Draped over shoulders (outer layer)' }, verbs: ['羽織る'] },
  { part: { vi: 'Cởi quần áo, giày, mũ', en: 'Taking off clothes, shoes, hat' }, verbs: ['脱ぐ'] },
  { part: { vi: 'Tháo kính, nhẫn, đồng hồ, khẩu trang', en: 'Taking off glasses, ring, watch, mask' }, verbs: ['外す'] },
]

function haystackOf(parts: (string | undefined)[]) {
  return foldVi(parts.filter(Boolean).join(' '))
}
const synonymHaystack = (w: SynonymWord) =>
  haystackOf([w.kanji, w.kana, w.meaning.en, w.meaning.vi, w.nuance.en, w.nuance.vi])
const collocationHaystack = (e: CollocationEntry) =>
  haystackOf([
    e.pattern,
    e.verb.kanji,
    e.verb.kana,
    e.verb.meaning.en,
    e.verb.meaning.vi,
    e.explanation.en,
    e.explanation.vi,
  ])
const auxiliaryHaystack = (a: AuxiliaryVerb) =>
  haystackOf([a.pattern, a.colloquial, a.meaning.en, a.meaning.vi, a.nuance.en, a.nuance.vi])

function posLabel(pos: string, verbGroup?: number | null): string {
  if (verbGroup === 1) return L('Group 1 (Godan)', 'Nhóm 1 (Godan)')
  if (verbGroup === 2) return L('Group 2 (Ichidan)', 'Nhóm 2 (Ichidan)')
  if (verbGroup === 3) return L('Irregular', 'Bất quy tắc')
  if (pos === 'verb-group1') return L('Group 1', 'Nhóm 1')
  if (pos === 'verb-group2') return L('Group 2', 'Nhóm 2')
  if (pos === 'verb-group3') return L('Group 3', 'Nhóm 3')
  return pos
}

function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

export function UsageView({ data }: { data: UsageData }) {
  const t = useT()
  const [tab, setTab] = useState<Tab>('synonyms')
  const [synonymId, setSynonymId] = useState(() => data.synonymGroups[0]?.id ?? '')
  const [particleId, setParticleId] = useState(() => data.collocationGroups[0]?.id ?? '')
  const [search, setSearch] = useState('')
  const query = foldVi(normalizeQuery(search))

  const collocationIndex = useMemo(() => {
    const byId = new Map<string, { pattern: string; groupId: string }>()
    for (const g of data.collocationGroups) {
      for (const e of g.entries) {
        byId.set(e.id, { pattern: e.pattern, groupId: g.id })
      }
    }
    return byId
  }, [data.collocationGroups])

  const synonymsShown = useMemo(() => {
    if (query) {
      return data.synonymGroups
        .map((g) => ({ ...g, words: g.words.filter((w) => synonymHaystack(w).includes(query)) }))
        .filter((g) => g.words.length > 0)
    }
    return data.synonymGroups.filter((g) => g.id === synonymId)
  }, [data.synonymGroups, query, synonymId])

  const collocationsShown = useMemo(() => {
    if (query) {
      return data.collocationGroups
        .map((g) => ({
          ...g,
          entries: g.entries.filter((e) => collocationHaystack(e).includes(query)),
        }))
        .filter((g) => g.entries.length > 0)
    }
    return data.collocationGroups.filter((g) => g.id === particleId)
  }, [data.collocationGroups, query, particleId])

  const auxiliariesShown = useMemo(
    () => (query ? data.auxiliaryVerbs.filter((a) => auxiliaryHaystack(a).includes(query)) : data.auxiliaryVerbs),
    [data.auxiliaryVerbs, query],
  )

  const noResults =
    (tab === 'synonyms' && synonymsShown.length === 0) ||
    (tab === 'particles' && collocationsShown.length === 0) ||
    (tab === 'auxiliary' && auxiliariesShown.length === 0)

  function jumpToContrast(contrastId: string) {
    const target = collocationIndex.get(contrastId)
    if (!target) return
    if (!query && target.groupId !== particleId) {
      setParticleId(target.groupId)
      window.setTimeout(() => scrollToId(contrastId), 60)
    } else {
      scrollToId(contrastId)
    }
  }

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <BackButton fallback="/reference" label={L('Reference', 'Tra cứu')} />
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold">
              {L('Usage & Nuances', 'Cách dùng & sắc thái')}{' '}
              <span lang="ja" className="text-base font-normal text-muted-foreground">
                使い方
              </span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {L(
                <>
                  Near-synonyms, fixed verb-particle pairings, and <span lang="ja">〜て</span>{' '}
                  auxiliary verbs.
                </>,
                <>
                  Từ gần nghĩa, cụm động từ đi với trợ từ cố định và trợ động từ{' '}
                  <span lang="ja">〜て</span>.
                </>,
              )}
            </p>
          </div>
          <GlossToggle />
        </div>
      </header>

      <div className="overflow-x-auto">
        <SegmentedTabs aria-label={L('Usage topics', 'Chủ đề cách dùng')}>
          <SegmentedTab
            active={tab === 'synonyms'}
            onClick={() => setTab('synonyms')}
            className="whitespace-nowrap"
          >
            {L('Similar Words', 'Từ gần nghĩa')}
            <span className="ml-1.5 text-xs text-muted-foreground">
              {data.synonymGroups.length}
            </span>
          </SegmentedTab>
          <SegmentedTab
            active={tab === 'particles'}
            onClick={() => setTab('particles')}
            className="whitespace-nowrap"
          >
            {L('Verb + Particle', 'Động từ + trợ từ')}
            <span className="ml-1.5 text-xs text-muted-foreground">
              {data.collocationGroups.length}
            </span>
          </SegmentedTab>
          <SegmentedTab
            active={tab === 'auxiliary'}
            onClick={() => setTab('auxiliary')}
            className="whitespace-nowrap"
          >
            {L('Auxiliary Verbs', 'Trợ động từ')}
            <span className="ml-1.5 text-xs text-muted-foreground">
              {data.auxiliaryVerbs.length}
            </span>
          </SegmentedTab>
        </SegmentedTabs>
      </div>

      <div className="sm:max-w-md">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder={L(
            'Search words, particles, patterns, or nuances…',
            'Tìm từ, trợ từ, mẫu câu hoặc sắc thái…',
          )}
        />
      </div>

      {!query && tab === 'synonyms' && (
        <div className="flex flex-wrap gap-1.5">
          {data.synonymGroups.map((g) => (
            <Chip
              key={g.id}
              active={synonymId === g.id}
              onClick={() => setSynonymId(g.id)}
            >
              {t(SYNONYM_SHORT[g.id]) || g.glossJa}{' '}
              <span className="ml-1 opacity-70">{g.words.length}</span>
            </Chip>
          ))}
        </div>
      )}

      {!query && tab === 'particles' && (
        <div className="flex flex-wrap gap-1.5">
          {data.collocationGroups.map((g) => (
            <Chip
              key={g.id}
              active={particleId === g.id}
              onClick={() => setParticleId(g.id)}
            >
              {t(PARTICLE_SHORT[g.id]) || t(g.title)}{' '}
              <span className="ml-1 opacity-70">{g.entries.length}</span>
            </Chip>
          ))}
        </div>
      )}

      {tab === 'synonyms' && (
        <div className="space-y-6">
          {synonymsShown.map((group) => (
            <SynonymGroupBlock
              key={group.id}
              group={group}
              showQuick={!query && group.id === 'wear'}
            />
          ))}
        </div>
      )}

      {tab === 'particles' && (
        <div className="space-y-6">
          {collocationsShown.map((group) => (
            <CollocationGroupBlock
              key={group.id}
              group={group}
              collocationIndex={collocationIndex}
              onJumpContrast={jumpToContrast}
            />
          ))}
        </div>
      )}

      {tab === 'auxiliary' && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {auxiliariesShown.map((entry) => (
            <AuxiliaryVerbCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}

      {noResults && (
        <div className="rounded-lg border py-10 text-center text-sm text-muted-foreground">
          {L('No matching usage entries.', 'Không có mục cách dùng phù hợp.')}
        </div>
      )}
    </div>
  )
}

function TrapCallout({ text }: { text: string }) {
  return (
    <div className="border-t bg-destructive/5 px-3.5 py-2.5 text-xs leading-relaxed">
      <span className="font-semibold text-destructive">{L('Common Trap: ', 'Lỗi hay gặp: ')}</span>
      <span className="text-foreground/90">{text}</span>
    </div>
  )
}

function WearQuickPick() {
  const t = useT()
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="border-b bg-muted/40 px-3.5 py-2 text-xs font-semibold text-muted-foreground uppercase">
        {L('Quick Pick by Body Part', 'Chọn nhanh theo vị trí')}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <tbody className="divide-y divide-border/60">
            {WEAR_QUICK.map((row) => (
              <tr key={row.part.en}>
                <td className="px-3.5 py-2">{t(row.part)}</td>
                <td className="px-3.5 py-2 text-right whitespace-nowrap">
                  <span className="inline-flex gap-1.5">
                    {row.verbs.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => scrollToId(`word-${v}`)}
                        lang="ja"
                        className="fx rounded-md border bg-background px-2 py-0.5 text-xs font-medium"
                      >
                        {v}
                      </button>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const SynonymGroupBlock = memo(function SynonymGroupBlock({
  group,
  showQuick,
}: {
  group: SynonymGroup
  showQuick: boolean
}) {
  const t = useT()
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
        <div className="min-w-0 space-x-2">
          <span lang="ja" className="text-lg font-semibold">
            {group.glossJa}
          </span>
          <span className="text-sm text-muted-foreground">{t(group.title)}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {L(`${group.words.length} words`, `${group.words.length} từ`)}
        </span>
      </div>

      {group.note && (
        <div className="rounded-lg border bg-muted/30 p-3.5 text-sm leading-relaxed">
          <div className="text-xs font-semibold text-muted-foreground uppercase">
            {L('Rule of Thumb', 'Mẹo nhớ nhanh')}
          </div>
          <p className="mt-1">{t(group.note)}</p>
        </div>
      )}

      {showQuick && <WearQuickPick />}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {group.words.map((w) => (
          <article
            key={w.kanji}
            id={`word-${w.kanji}`}
            className="flex min-w-0 scroll-mt-20 flex-col rounded-lg border bg-card p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <RubyPair kanji={w.kanji} kana={w.kana} className="text-lg font-semibold" />
              <Badge variant="secondary" className="rounded-md font-normal">
                {posLabel(w.pos, w.verbGroup)}
              </Badge>
            </div>
            <div className="mt-1 text-sm font-medium text-muted-foreground">{t(w.meaning)}</div>
            <p className="mt-2 flex-1 text-sm leading-relaxed">{t(w.nuance)}</p>
            <div className="mt-3 rounded-md border bg-muted/30 px-3 py-2 text-sm">
              <RubyPair kanji={w.example.ja} kana={w.example.kana} className="leading-loose" />
              <div className="mt-0.5 text-xs text-muted-foreground">{t(w.example)}</div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
})

const CollocationGroupBlock = memo(function CollocationGroupBlock({
  group,
  collocationIndex,
  onJumpContrast,
}: {
  group: CollocationGroup
  collocationIndex: ReadonlyMap<string, { pattern: string; groupId: string }>
  onJumpContrast: (id: string) => void
}) {
  const t = useT()
  return (
    <section className="space-y-3">
      <div className="border-b pb-2">
        <h2 className="text-base font-semibold">{t(group.title)}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t(group.description)}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {group.entries.map((entry) => {
          const contrast = entry.contrastId ? collocationIndex.get(entry.contrastId) : undefined
          return (
            <article
              key={entry.id}
              id={entry.id}
              className="flex min-w-0 scroll-mt-20 flex-col overflow-hidden rounded-lg border bg-card"
            >
              <div className="flex flex-1 flex-col gap-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span lang="ja" className="text-base font-semibold">
                    {entry.pattern}
                  </span>
                  <Badge variant="outline" className="rounded-md font-medium">
                    <span lang="ja">{entry.particle}</span>
                  </Badge>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <RubyPair kanji={entry.verb.kanji} kana={entry.verb.kana} className="font-medium" />
                  <span className="text-muted-foreground">{t(entry.verb.meaning)}</span>
                </div>
                <p className="flex-1 text-sm leading-relaxed">{t(entry.explanation)}</p>
                <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                  <RubyPair
                    kanji={entry.example.ja}
                    kana={entry.example.kana}
                    className="leading-loose"
                  />
                  <div className="mt-0.5 text-xs text-muted-foreground">{t(entry.example)}</div>
                </div>
                {contrast && entry.contrastId && (
                  <button
                    type="button"
                    onClick={() => onJumpContrast(entry.contrastId!)}
                    className="self-start text-xs font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {L(
                      <>Compare With <span lang="ja">{contrast.pattern}</span></>,
                      <>So sánh với <span lang="ja">{contrast.pattern}</span></>,
                    )}
                  </button>
                )}
              </div>
              {entry.trap && <TrapCallout text={t(entry.trap)} />}
            </article>
          )
        })}
      </div>
    </section>
  )
})

const AuxiliaryVerbCard = memo(function AuxiliaryVerbCard({ entry }: { entry: AuxiliaryVerb }) {
  const t = useT()
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card">
      <div className="flex-1 space-y-2 p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span lang="ja" className="text-lg font-semibold">
            {entry.pattern}
          </span>
          {entry.colloquial && (
            <span lang="ja" className="text-xs text-muted-foreground">
              {entry.colloquial}
            </span>
          )}
        </div>
        <div className="text-sm font-medium text-muted-foreground">{t(entry.meaning)}</div>
        <p className="text-sm leading-relaxed">{t(entry.nuance)}</p>
        <div className="space-y-2 pt-1">
          {entry.examples.map((ex, i) => (
            <div key={i} className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
              <RubyPair kanji={ex.ja} kana={ex.kana} className="leading-loose" />
              <div className="mt-0.5 text-xs text-muted-foreground">{t(ex)}</div>
            </div>
          ))}
        </div>
      </div>
      {entry.trap && <TrapCallout text={t(entry.trap)} />}
    </article>
  )
})
