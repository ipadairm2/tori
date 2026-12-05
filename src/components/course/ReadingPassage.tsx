import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { ReadingText } from '@/components/course/ReadingFurigana'
import type { ReadingFuriganaMap } from '@/components/course/reading-furigana'
import { BreakdownBadge, GrammarIdChip, SentenceBreakdown } from '@/components/course/SentenceBreakdown'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { formatGrammarPattern, useGrammarIndex } from '@/lib/tori/grammar-index'
import type {
  GrammarIndex,
  GrammarPoint,
  ReadingParagraph,
  ReadingSentence,
  SentenceBreakdownData,
} from '@/lib/tori/types'
import { cn } from '@/lib/utils'

const normalizeSentence = (text: string) =>
  text.replace(/^[①-⑳☑□\d.\s]+/, '').replace(/\s/g, '')

type Selection = { paragraph: number; sentence: number | null }

export function ReadingPassage({
  paragraphs,
  annotations,
  chapter,
  shardGrammar,
  furiganaMap,
  showFurigana,
}: {
  paragraphs: ReadingParagraph[]
  annotations: SentenceBreakdownData[]
  chapter: number
  shardGrammar: ReadonlyMap<string, GrammarPoint>
  furiganaMap: ReadingFuriganaMap | null
  showFurigana: boolean
}) {
  const t = useT()
  const gloss = useGloss()
  const grammarIndex = useGrammarIndex()
  const [view, setView] = useState<'sentences' | 'paragraphs'>('sentences')
  const [selected, setSelected] = useState<Selection | null>(null)
  const [focusGrammar, setFocusGrammar] = useState<string | null>(null)
  const [showAllTranslations, setShowAllTranslations] = useState(false)

  const breakdownMap = useMemo(() => {
    const exact = new Map<string, SentenceBreakdownData>()
    const list: { norm: string; data: SentenceBreakdownData }[] = []
    for (const item of annotations) {
      const norm = normalizeSentence(item.sentence)
      if (!norm) continue
      if (!exact.has(norm)) exact.set(norm, item)
      list.push({ norm, data: item })
    }
    return { exact, list }
  }, [annotations])

  const breakdownOf = (line: ReadingSentence): SentenceBreakdownData | undefined => {
    const norm = normalizeSentence(line.jp)
    return (
      breakdownMap.exact.get(norm) ??
      breakdownMap.list.find((entry) => norm.includes(entry.norm))?.data
    )
  }

  const usedCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const para of paragraphs) {
      for (const s of para) {
        for (const id of s.grammarIds) {
          counts.set(id, (counts.get(id) ?? 0) + 1)
        }
      }
    }
    return counts
  }, [paragraphs])

  const chapterGrammar = useMemo(() => [...shardGrammar.values()], [shardGrammar])
  const otherGrammarIds = useMemo(
    () => [...usedCounts.keys()].filter((id) => !shardGrammar.has(id)),
    [usedCounts, shardGrammar],
  )

  const isSelected = (p: number, s: number | null) =>
    selected?.paragraph === p && selected.sentence === s

  function toggleSelect(p: number, s: number | null) {
    setSelected((prev) =>
      prev?.paragraph === p && prev.sentence === s ? null : { paragraph: p, sentence: s },
    )
  }

  function toggleFocus(id: string) {
    setFocusGrammar((prev) => (prev === id ? null : id))
    setView('sentences')
  }

  return (
    <div className="space-y-4">
      {(chapterGrammar.length > 0 || otherGrammarIds.length > 0) && (
        <details className="rounded-lg border bg-muted/30 px-3.5 py-2.5" open>
          <summary className="text-sm font-medium">
            {L(`Grammar Map · Chapter ${chapter}`, `Sơ đồ ngữ pháp · Bài ${chapter}`)}
          </summary>
          <p className="mt-1 text-xs text-muted-foreground">
            {L(
              'Select a pattern to highlight every sentence in this passage that uses it.',
              'Chọn một mẫu ngữ pháp để tô sáng các câu dùng mẫu đó trong bài.',
            )}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {chapterGrammar.map((g) => {
              const count = usedCounts.get(g.id) ?? 0
              return (
                <Chip
                  key={g.id}
                  active={focusGrammar === g.id}
                  disabled={count === 0}
                  onClick={() => toggleFocus(g.id)}
                  title={t(g.meaning)}
                  className="h-auto py-1"
                >
                  <span lang="ja" className="font-medium">
                    {formatGrammarPattern(g.pattern, gloss)}
                  </span>
                  <span className="ml-1.5 text-[11px] text-muted-foreground">
                    {count > 0 ? `×${count}` : L('not tagged', 'chưa gắn')}
                  </span>
                </Chip>
              )
            })}
            {otherGrammarIds.map((id) => {
              const count = usedCounts.get(id) ?? 0
              const entry = grammarIndex?.[id]
              return (
                <Chip
                  key={id}
                  active={focusGrammar === id}
                  onClick={() => toggleFocus(id)}
                  title={
                    entry
                      ? `${t(entry.meaning)} (${L(`Chapter ${entry.ch}`, `Bài ${entry.ch}`)})`
                      : undefined
                  }
                  className="h-auto py-1"
                >
                  {entry ? (
                    <>
                      <span lang="ja" className="font-medium">
                        {formatGrammarPattern(entry.pattern, gloss)}
                      </span>
                      <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                        {L(`Ch.${entry.ch}`, `B.${entry.ch}`)}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">…</span>
                  )}
                  <span className="ml-1.5 text-[11px] text-muted-foreground">×{count}</span>
                </Chip>
              )
            })}
          </div>
          {focusGrammar && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t pt-2 text-xs">
              <GrammarIdChip
                id={focusGrammar}
                chapter={chapter}
                shardGrammar={shardGrammar}
                grammarIndex={grammarIndex}
              />
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setFocusGrammar(null)}
              >
                {L('Clear Highlight', 'Bỏ tô sáng')}
              </Button>
            </div>
          )}
        </details>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedTabs size="compact" aria-label={L('Reading view mode', 'Chế độ xem bài đọc')}>
          <SegmentedTab
            active={view === 'sentences'}
            onClick={() => {
              setView('sentences')
              setSelected(null)
            }}
          >
            {L('Sentences', 'Từng câu')}
          </SegmentedTab>
          <SegmentedTab
            active={view === 'paragraphs'}
            onClick={() => {
              setView('paragraphs')
              setSelected(null)
            }}
          >
            {L('Paragraphs', 'Theo đoạn')}
          </SegmentedTab>
        </SegmentedTabs>

        {view === 'sentences' && (
          <Button
            variant="outline"
            size="xs"
            aria-pressed={showAllTranslations}
            onClick={() => setShowAllTranslations((v) => !v)}
          >
            {showAllTranslations
              ? L('Hide Translations', 'Ẩn bản dịch')
              : L('Show Translations', 'Hiện bản dịch')}
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        {view === 'sentences'
          ? L(
              'Select any sentence to inspect its translation, grammar, and phrase breakdown.',
              'Chọn câu bất kỳ để xem bản dịch, ngữ pháp và phân tích cụm từ.',
            )
          : L(
              'Read each paragraph straight through, then open it to check sentence-by-sentence translations.',
              'Đọc liền cả đoạn rồi mở ra để xem bản dịch từng câu.',
            )}
      </p>

      <div className="space-y-5">
        {paragraphs.map((paragraph, pIdx) => {
          const paraOpen = isSelected(pIdx, null)
          return (
            <section key={pIdx} className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {L(`Paragraph ${pIdx + 1}`, `Đoạn ${pIdx + 1}`)}
                </span>
                {paragraph.length > 1 && (
                  <button
                    type="button"
                    onClick={() => toggleSelect(pIdx, null)}
                    aria-expanded={paraOpen}
                    aria-controls={`reading-para-${pIdx}`}
                    className="text-xs text-muted-foreground underline-offset-2 transition-colors duration-100 hover:text-foreground hover:underline"
                  >
                    {paraOpen
                      ? L('Hide Whole Paragraph', 'Ẩn cả đoạn')
                      : L('Analyze Whole Paragraph', 'Phân tích cả đoạn')}
                  </button>
                )}
              </div>

              {view === 'paragraphs' ? (
                <button
                  type="button"
                  onClick={() => toggleSelect(pIdx, null)}
                  aria-expanded={paraOpen}
                  aria-controls={`reading-para-${pIdx}`}
                  className="w-full rounded-md px-2 py-2 text-left transition-colors duration-100 hover:bg-muted/40"
                >
                  <span lang="ja" className="text-base leading-[2.3] break-words sm:text-lg">
                    {paragraph.map((s, sIdx) => (
                      <ReadingText
                        key={sIdx}
                        text={s.jp}
                        map={furiganaMap}
                        show={showFurigana}
                      />
                    ))}
                  </span>
                </button>
              ) : (
                <div className="divide-y divide-border/70">
                  {paragraph.map((sentence, sIdx) => {
                    const open = isSelected(pIdx, sIdx)
                    const lit = Boolean(focusGrammar && sentence.grammarIds.includes(focusGrammar))
                    const breakdown = breakdownOf(sentence)
                    return (
                      <div key={sIdx} className="min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleSelect(pIdx, sIdx)}
                          aria-expanded={open}
                          aria-controls={`reading-sent-${pIdx}-${sIdx}`}
                          className={cn(
                            'flex w-full items-start gap-2 rounded-md border-l-2 px-2 py-2.5 text-left transition-colors duration-100',
                            lit
                              ? 'border-l-primary bg-primary/5'
                              : 'border-l-transparent',
                            open ? 'bg-muted/50' : 'hover:bg-muted/35',
                          )}
                        >
                          <span className="mt-1.5 shrink-0 text-muted-foreground">
                            {open ? (
                              <ChevronDown className="size-3.5" />
                            ) : (
                              <ChevronRight className="size-3.5" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 space-y-1">
                            <span
                              lang="ja"
                              className="block text-base leading-[2.2] break-words sm:text-lg"
                            >
                              <ReadingText
                                text={sentence.jp}
                                map={furiganaMap}
                                show={showFurigana}
                              />
                            </span>
                            {showAllTranslations && !open && (
                              <span className="block text-xs text-muted-foreground">
                                {t(sentence.translation)}
                              </span>
                            )}
                          </span>
                          {breakdown && (
                            <span className="mt-1 shrink-0">
                              <BreakdownBadge />
                            </span>
                          )}
                        </button>

                        <div id={`reading-sent-${pIdx}-${sIdx}`} aria-live="polite">
                          {open && (
                            <AnalysisPanel
                              lines={[sentence]}
                              whole={false}
                              breakdown={breakdown}
                              chapter={chapter}
                              shardGrammar={shardGrammar}
                              grammarIndex={grammarIndex}
                              furiganaMap={furiganaMap}
                              showFurigana={showFurigana}
                            />
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <div id={`reading-para-${pIdx}`} aria-live="polite">
                {paraOpen && (
                  <AnalysisPanel
                    lines={paragraph}
                    whole={true}
                    chapter={chapter}
                    shardGrammar={shardGrammar}
                    grammarIndex={grammarIndex}
                    furiganaMap={furiganaMap}
                    showFurigana={showFurigana}
                  />
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function AnalysisPanel({
  lines,
  whole,
  breakdown,
  chapter,
  shardGrammar,
  grammarIndex,
  furiganaMap,
  showFurigana,
}: {
  lines: ReadingSentence[]
  whole: boolean
  breakdown?: SentenceBreakdownData
  chapter: number
  shardGrammar: ReadonlyMap<string, GrammarPoint>
  grammarIndex: GrammarIndex | null
  furiganaMap: ReadingFuriganaMap | null
  showFurigana: boolean
}) {
  const t = useT()
  const grammarIds = [...new Set(lines.flatMap((s) => s.grammarIds))]

  return (
    <div className="my-2 rounded-lg border bg-muted/30 p-3.5 text-sm leading-relaxed">
      <div className="text-xs font-medium text-muted-foreground">
        {whole ? L('Sentence by Sentence', 'Dịch từng câu') : L('Translation', 'Bản dịch')}
      </div>

      {whole ? (
        <ol className="mt-2 space-y-2.5">
          {lines.map((s, idx) => (
            <li key={idx} className="space-y-0.5">
              <div lang="ja" className="text-sm leading-loose text-muted-foreground break-words">
                <ReadingText text={s.jp} map={furiganaMap} show={showFurigana} />
              </div>
              <div>{t(s.translation)}</div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1">{t(lines[0]?.translation)}</p>
      )}

      {breakdown && (
        <SentenceBreakdown
          key={breakdown.sentence}
          data={breakdown}
          chapter={chapter}
          shardGrammar={shardGrammar}
          grammarIndex={grammarIndex}
        />
      )}

      {grammarIds.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t pt-3">
          <div className="text-xs font-medium text-muted-foreground">
            {L('Grammar Used Here', 'Ngữ pháp đã dùng')}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {grammarIds.map((id) => (
              <GrammarIdChip
                key={id}
                id={id}
                chapter={chapter}
                shardGrammar={shardGrammar}
                grammarIndex={grammarIndex}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
