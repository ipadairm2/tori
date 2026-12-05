import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type {
  CriticalRevisionData,
  CriticalPillar,
  BilingualText,
} from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { formatGrammarPattern, useGrammarIndex } from '@/lib/tori/grammar-index'
import { useExamStore } from '@/lib/exams/store'
import { GrammarRefChip } from '@/components/course/GrammarRef'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Badge } from '@/components/ui/badge'
import { Chip, ChipGroup } from '@/components/ui/chip'
import { SegmentedTabs, SegmentedTab } from '@/components/ui/segmented-tabs'
import { CriticalOverviewTab } from './critical/CriticalOverviewTab'
import { RevisionList } from './critical/RevisionList'

const grammarSubs = [
  ['tier_s', L('Tier S Hot', 'Hạng S hay ra')],
  ['tier_a', L('Tier A Rotation', 'Hạng A xoay vòng')],
  ['blind_spots', L('Blind Spots', 'Điểm mù')],
  ['n5_crossover', L('N5 Traps', 'Bẫy N5')],
  ['all_n4', L('All N4', 'Toàn bộ N4')],
  ['showdowns', L('Showdowns', 'Cặp dễ nhầm')],
  ['star_cloze', L('★ & Cloze', '★ & Điền đoạn')],
]
const kanjiSubs = [
  ['tested', L('Tested M1/M2', 'Đã ra M1/M2')],
  ['anchors', L('N4 Anchors', 'Kanji trụ cột N4')],
  ['non_anchor', L('Non-Anchors', 'Ngoài trụ cột')],
  ['lookalikes', L('Look-Alikes', 'Chữ gần giống')],
]
const vocabSubs = [
  ['m5_usage', L('M5 Usage Traps', 'Bẫy cách dùng M5')],
  ['m4_paraphrase', L('M4 Paraphrases', 'Đồng nghĩa M4')],
  ['adverbs', L('Adverbs & Connectors', 'Trạng từ & liên từ')],
  ['transitivity', L('Transitivity Pairs', 'Cặp tự - tha động từ')],
  ['verbs', L('Core Verbs', 'Động từ cốt lõi')],
  ['kango', L('Kango & Suru', 'Từ Hán & する')],
  ['adjectives', L('Adjectives', 'Tính từ')],
  ['katakana', 'Katakana'],
  ['keigo', L('Keigo', 'Kính ngữ')],
  ['objects_suffixes', L('Objects & Suffixes', 'Đồ vật & hậu tố')],
]

export function CriticalRevisionView({
  data,
  tab,
  sub,
  onChange,
}: {
  data: CriticalRevisionData
  tab: CriticalPillar
  sub: string
  onChange: (tab: CriticalPillar, sub: string) => void
}) {
  const t = useT(),
    gloss = useGloss(),
    { criticalStatus, setCriticalStatus } = useExamStore((s) => s)
  const grammarIndex = useGrammarIndex()
  const [tiers, setTiers] = useState<string[]>([])
  const ids = [
    ...data.grammar.items,
    ...data.kanji.tested,
    ...data.kanji.anchors,
    ...data.kanji.nonAnchors,
    ...data.vocab.items,
  ].map((x) => x.id)
  const known = ids.filter((id) => criticalStatus[id] === 'known').length,
    review = ids.filter((id) => criticalStatus[id] === 'review').length
  const subs =
    tab === 'grammar' ? grammarSubs : tab === 'kanji' ? kanjiSubs : vocabSubs
  const active = subs.some((s) => s[0] === sub) ? sub : subs[0][0]
  const props = { statuses: criticalStatus, onStatus: setCriticalStatus }
  const note = (value?: BilingualText) =>
    value ? (
      <p className="whitespace-pre-line text-muted-foreground">{t(value)}</p>
    ) : null
  const jp = (value?: string) =>
    value ? (
      <p lang="ja" className="whitespace-pre-line leading-loose">
        {value}
      </p>
    ) : null
  const hits = (values: string[]) =>
    values.length ? (
      <p className="text-xs text-muted-foreground">{values.join(' · ')}</p>
    ) : null
  const chapter = (n?: number) =>
    n ? (
      <EntityPreview target={{ kind: 'chapter', chapter: n }}>
        <Link
          preload={false}
          to="/course/$chapter"
          params={{ chapter: String(n) }}
          className="text-xs underline"
        >
          {L(`Chapter ${n}`, `Bài ${n}`)}
        </Link>
      </EntityPreview>
    ) : null
  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">{t(data.title)}</h2>
        <p className="text-sm text-muted-foreground">{t(data.subtitle)}</p>
        <p className="text-xs text-muted-foreground">
          {data.examDate} · {known}/{ids.length} {L('Known', 'đã chắc')} · {review} {L('Review', 'cần ôn')} ·{' '}
          {data.version}
        </p>
      </div>
      <SegmentedTabs
        className="flex w-fit max-w-full flex-wrap"
        aria-label={L('Critical Revision Tabs', 'Thẻ ôn trọng tâm')}
      >
        {(['overview', 'grammar', 'kanji', 'vocab'] as const).map((p) => (
          <SegmentedTab
            key={p}
            active={tab === p}
            onClick={() => onChange(p, '')}
          >
            {p === 'overview'
              ? L('Overview & Sprint', 'Tổng quan & nước rút')
              : p === 'grammar'
                ? L('Grammar', 'Ngữ pháp')
                : p === 'kanji'
                  ? L('Kanji', 'Kanji')
                  : L('Vocabulary', 'Từ vựng')}
          </SegmentedTab>
        ))}
      </SegmentedTabs>
      {tab === 'overview' ? (
        <CriticalOverviewTab data={data} onJump={onChange} />
      ) : (
        <>
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label={L('Revision Category', 'Nhóm ôn tập')}
          >
            {subs.map(([id, label]) => (
              <Chip
                key={id}
                active={active === id}
                onClick={() => onChange(tab, id)}
                className="h-auto min-h-7 py-1"
              >
                {label}
              </Chip>
            ))}
          </div>
          {tab === 'grammar' &&
            (active === 'showdowns' ? (
              <RevisionList
                key={active}
                items={data.grammar.showdowns}
                {...props}
                title={(x) => <h3 className="font-medium">{t(x.title)}</h3>}
              >
                {(x) => (
                  <>
                    {x.entries.map((e, i) => (
                      <div key={i} className="space-y-1 border-t pt-2">
                        {jp(e.form)}
                        {note(e.rule)}
                        {jp(e.exampleJa)}
                        {note(e.exampleMeaning)}
                      </div>
                    ))}
                    {note(x.examRule)}
                  </>
                )}
              </RevisionList>
            ) : active === 'star_cloze' ? (
              <>
                <RevisionList
                  key="stars"
                  items={data.grammar.starSkeletons}
                  {...props}
                  title={(x) => jp(x.skeleton)}
                >
                  {(x) => (
                    <>
                      {note(x.slots)}
                      {jp(x.exampleJa)}
                      {note(x.trap)}
                    </>
                  )}
                </RevisionList>
                <RevisionList
                  key="cloze"
                  items={data.grammar.clozeSlots}
                  {...props}
                  title={(x) => <h3>{t(x.slotType)}</h3>}
                >
                  {(x) => (
                    <>
                      {jp(x.signal)}
                      {note(x.strategy)}
                    </>
                  )}
                </RevisionList>
              </>
            ) : (
              <RevisionList
                key={active}
                items={data.grammar.items.filter((x) =>
                  active === 'tier_s'
                    ? x.tier === 'S'
                    : active === 'tier_a'
                      ? x.tier === 'A'
                      : active === 'blind_spots'
                        ? x.tier === 'blind_spot'
                        : active === 'n5_crossover'
                          ? x.tier === 'n5_crossover'
                          : !['blind_spot', 'n5_crossover'].includes(x.tier),
                )}
                {...props}
                title={(x) => (
                  <div className="space-y-1">
                    <Badge variant="outline">{x.tier}</Badge>
                    {jp(formatGrammarPattern(x.pattern, gloss))}
                  </div>
                )}
              >
                {(x) => (
                  <>
                    {x.formation && jp(formatGrammarPattern(x.formation, gloss))}
                    {note(x.meaning)}
                    {hits(x.examHits)}
                    {note(x.trap)}
                    {x.example && (
                      <>
                        {jp(x.example.ja)}
                        {note(x.example.meaning)}
                      </>
                    )}
                    {x.contrasts?.map((c, i) => {
                      const contrastPattern = data.grammar.items.find(
                        (item) => item.id === c.withId,
                      )?.pattern
                      return (
                        <div key={i} className="border-l-2 pl-3">
                          {jp(c.pair.ja)}
                          {jp(c.pair.vsJa)}
                          {note(c.diff)}
                          {contrastPattern && (
                            <p lang="ja" className="text-xs">
                              {formatGrammarPattern(contrastPattern, gloss)}
                            </p>
                          )}
                        </div>
                      )
                    })}
                    {x.grammarId ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <GrammarRefChip id={x.grammarId} index={grammarIndex} />
                      </div>
                    ) : (
                      chapter(x.chapter)
                    )}
                  </>
                )}
              </RevisionList>
            ))}
          {tab === 'kanji' &&
            (active === 'lookalikes' ? (
              <RevisionList
                key={active}
                items={data.kanji.lookAlikes}
                {...props}
                title={(x) => (
                  <h3 lang="ja" className="text-xl">
                    {x.chars.join(' / ')}
                  </h3>
                )}
              >
                {(x) => (
                  <>
                    {gloss === 'vi' && x.hanviet.length > 0 && (
                      <p>{x.hanviet.join(' / ')}</p>
                    )}
                    {note(x.cue)}
                    {x.compounds.map((c, i) => (
                      <div key={i}>
                        {jp(`${c.word} (${c.kana})`)}
                        {note(c.meaning)}
                      </div>
                    ))}
                  </>
                )}
              </RevisionList>
            ) : (
              <>
                {active === 'anchors' && (
                  <ChipGroup
                    label={L('Tier', 'Hạng')}
                    onLabelClick={() =>
                      setTiers(tiers.length ? [] : ['S', 'A', 'B'])
                    }
                  >
                    {['S', 'A', 'B'].map((tier) => (
                      <Chip
                        key={tier}
                        active={tiers.includes(tier)}
                        onClick={() =>
                          setTiers((prev) =>
                            prev.includes(tier)
                              ? prev.filter((x) => x !== tier)
                              : [...prev, tier],
                          )
                        }
                      >
                        {tier}
                      </Chip>
                    ))}
                  </ChipGroup>
                )}
                <RevisionList
                  key={`${active}-${tiers.join('')}`}
                  items={(active === 'tested'
                    ? data.kanji.tested
                    : active === 'anchors'
                      ? data.kanji.anchors
                      : data.kanji.nonAnchors
                  ).filter(
                    (x) =>
                      active !== 'anchors' ||
                      !tiers.length ||
                      tiers.includes(x.tier),
                  )}
                  {...props}
                  title={(x) => (
                    <div className="flex flex-wrap items-center gap-2">
                      <EntityPreview target={{ kind: 'kanji', char: x.char }}>
                        <Link
                          preload={false}
                          to="/kanji/$char"
                          params={{ char: x.char }}
                          lang="ja"
                          className="text-2xl underline-offset-4 hover:underline"
                        >
                          {x.char}
                        </Link>
                      </EntityPreview>
                      <Badge variant="outline">
                        {x.tier} · {x.bucket}
                      </Badge>
                    </div>
                  )}
                >
                  {(x) => (
                    <>
                      {gloss === 'vi' && x.hanviet && <p>{x.hanviet}</p>}
                      {note(x.meaning)}
                      {jp(
                        `音: ${x.onyomi.join('、')} · 訓: ${x.kunyomi.join('、')}`,
                      )}
                      {x.mondai && (
                        <p className="text-xs">
                          {x.mondai.join(' · ')}
                          {x.isAnchor ? L(' · Anchor', ' · Trụ cột') : ''}
                        </p>
                      )}
                      {hits(x.examHits)}
                      {x.keyWords.map((w, i) => (
                        <div key={i}>
                          {jp(`${w.word} (${w.kana})`)}
                          {note(w.meaning)}
                        </div>
                      ))}
                      {note(x.trap)}
                      {chapter(x.chapter)}
                    </>
                  )}
                </RevisionList>
              </>
            ))}
          {tab === 'vocab' && (
            <RevisionList
              key={active}
              items={data.vocab.items.filter((x) => x.category === active)}
              {...props}
              title={(x) => jp(x.word)}
            >
              {(x) => {
                const meta = [gloss === 'vi' ? x.hanviet : undefined, x.pos, x.tag]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <>
                    {jp(x.kana)}
                    {meta && <p className="text-xs text-muted-foreground">{meta}</p>}
                    {note(x.meaning)}
                    {jp(x.pairJa)}
                    {jp(x.pairKana)}
                    {hits(x.examHits)}
                    {note(x.correctUsage)}
                    {note(x.trap)}
                    {jp(x.exampleJa)}
                    {note(x.exampleMeaning)}
                  </>
                )
              }}
            </RevisionList>
          )}
        </>
      )}
    </div>
  )
}
