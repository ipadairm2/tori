import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type {
  CriticalRevisionData,
  CriticalPillar,
  BilingualText,
} from '@/lib/tori/exam-types'
import { useT } from '@/lib/tori/gloss'
import { useExamStore } from '@/lib/exams/store'
import { Badge } from '@/components/ui/badge'
import { Chip, ChipGroup } from '@/components/ui/chip'
import { SegmentedTabs, SegmentedTab } from '@/components/ui/segmented-tabs'
import { CriticalOverviewTab } from './critical/CriticalOverviewTab'
import { RevisionList } from './critical/RevisionList'

const grammarSubs = [
  ['tier_s', 'Tier S Hot'],
  ['tier_a', 'Tier A Rotation'],
  ['blind_spots', 'Blind Spots'],
  ['n5_crossover', 'N5 Traps'],
  ['all_n4', 'All N4'],
  ['showdowns', 'Showdowns'],
  ['star_cloze', '★ & Cloze'],
]
const kanjiSubs = [
  ['tested', 'Tested M1/M2'],
  ['anchors', 'N4 Anchors'],
  ['non_anchor', 'Non-Anchors'],
  ['lookalikes', 'Look-Alikes'],
]
const vocabSubs = [
  ['m5_usage', 'M5 Usage Traps'],
  ['m4_paraphrase', 'M4 Paraphrases'],
  ['adverbs', 'Adverbs & Connectors'],
  ['transitivity', 'Transitivity Pairs'],
  ['verbs', 'Core Verbs'],
  ['kango', 'Kango & Suru'],
  ['adjectives', 'Adjectives'],
  ['katakana', 'Katakana'],
  ['keigo', 'Keigo'],
  ['objects_suffixes', 'Objects & Suffixes'],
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
    { criticalStatus, setCriticalStatus } = useExamStore((s) => s)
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
      <Link
        preload={false}
        to="/course/$chapter"
        params={{ chapter: String(n) }}
        className="text-xs underline"
      >
        Chapter {n}
      </Link>
    ) : null
  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">{t(data.title)}</h2>
        <p className="text-sm text-muted-foreground">{t(data.subtitle)}</p>
        <p className="text-xs text-muted-foreground">
          {data.examDate} · {known}/{ids.length} Known · {review} Review ·{' '}
          {data.version}
        </p>
      </div>
      <SegmentedTabs
        className="flex w-fit max-w-full flex-wrap"
        aria-label="Critical Revision Tabs"
      >
        {(['overview', 'grammar', 'kanji', 'vocab'] as const).map((p) => (
          <SegmentedTab
            key={p}
            active={tab === p}
            onClick={() => onChange(p, '')}
          >
            {p === 'overview'
              ? 'Overview & Sprint'
              : p === 'grammar'
                ? 'Grammar'
                : p === 'kanji'
                  ? 'Kanji'
                  : 'Vocabulary'}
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
            aria-label="Revision Category"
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
                    {jp(x.pattern)}
                  </div>
                )}
              >
                {(x) => (
                  <>
                    {jp(x.formation)}
                    {note(x.meaning)}
                    {hits(x.examHits)}
                    {note(x.trap)}
                    {x.example && (
                      <>
                        {jp(x.example.ja)}
                        {note(x.example.meaning)}
                      </>
                    )}
                    {x.contrasts?.map((c, i) => (
                      <div key={i} className="border-l-2 pl-3">
                        {jp(c.pair.ja)}
                        {jp(c.pair.vsJa)}
                        {note(c.diff)}
                        <p lang="ja" className="text-xs">
                          {
                            data.grammar.items.find(
                              (item) => item.id === c.withId,
                            )?.pattern
                          }
                        </p>
                      </div>
                    ))}
                    {chapter(x.chapter)}
                    {x.grammarId && (
                      <p className="text-xs text-muted-foreground">
                        {x.grammarId}
                      </p>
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
                    <p>{x.hanviet.join(' / ')}</p>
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
                    label="Tier"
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
                      <Link
                        preload={false}
                        to="/kanji/$char"
                        params={{ char: x.char }}
                        lang="ja"
                        className="text-2xl underline-offset-4 hover:underline"
                      >
                        {x.char}
                      </Link>
                      <Badge variant="outline">
                        {x.tier} · {x.bucket}
                      </Badge>
                    </div>
                  )}
                >
                  {(x) => (
                    <>
                      <p>{x.hanviet}</p>
                      {note(x.meaning)}
                      {jp(
                        `音: ${x.onyomi.join('、')} · 訓: ${x.kunyomi.join('、')}`,
                      )}
                      {x.mondai && (
                        <p className="text-xs">
                          {x.mondai.join(' · ')}
                          {x.isAnchor ? ' · Anchor' : ''}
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
              {(x) => (
                <>
                  {jp(x.kana)}
                  <p className="text-xs text-muted-foreground">
                    {[x.hanviet, x.pos, x.tag].filter(Boolean).join(' · ')}
                  </p>
                  {note(x.meaning)}
                  {jp(x.pairJa)}
                  {jp(x.pairKana)}
                  {hits(x.examHits)}
                  {note(x.correctUsage)}
                  {note(x.trap)}
                  {jp(x.exampleJa)}
                  {note(x.exampleMeaning)}
                </>
              )}
            </RevisionList>
          )}
        </>
      )}
    </div>
  )
}
