import { useMemo, useState } from 'react'
import { ReadingText } from '@/components/course/ReadingFurigana'
import {
  setReadingFurigana,
  useReadingFurigana,
  useReadingFuriganaMap,
  type ReadingFuriganaMap,
} from '@/components/course/reading-furigana'
import { ReadingPassage } from '@/components/course/ReadingPassage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import type {
  Bilingual,
  ChapterShard,
  GrammarPoint,
  ReadingContext,
  ReadingParagraph,
  SentenceBreakdownData,
} from '@/lib/tori/types'
import { cn } from '@/lib/utils'

const PRACTICE_EXERCISE = { practice: 4, review: 5 } as const

interface ReadingQuestionItem {
  jp: string
  options: string[]
  answer: number | null
  explanation: Bilingual
}

interface ReadingExercise {
  key: string
  exercise: number
  label: string
  title?: Bilingual
  context?: ReadingContext
  paragraphs: ReadingParagraph[]
  guideSentences: SentenceBreakdownData[]
  questions: ReadingQuestionItem[]
}

function buildExercises(shard: ChapterShard): ReadingExercise[] {
  const ch = shard.chapter
  const items: ReadingExercise[] = []

  const passageEntries = Object.entries(shard.reading.passages)
    .map(([key, paragraphs]) => {
      const n = Number(key.split('-')[1])
      return { key, exercise: n, paragraphs }
    })
    .sort((a, b) => a.exercise - b.exercise)

  for (const { key, exercise, paragraphs } of passageEntries) {
    const guide = shard.reading.guides.find((g) => g.exercise === exercise)
    const questions: ReadingQuestionItem[] = guide?.question
      ? [
          {
            jp: guide.question.jp,
            options: guide.question.options,
            answer: guide.answer,
            explanation: guide.explanation,
          },
        ]
      : []
    items.push({
      key,
      exercise,
      label: L(`Exercise ${exercise}`, `Bài tập ${exercise}`),
      title: guide?.title,
      context: shard.reading.contexts[key],
      paragraphs,
      guideSentences: guide?.sentences ?? [],
      questions,
    })
  }

  for (const p of shard.reading.practice) {
    const exercise = PRACTICE_EXERCISE[p.kind]
    items.push({
      key: `${ch}-${exercise}`,
      exercise,
      label: p.kind === 'practice' ? L('Extra Practice', 'Luyện thêm') : L('Review Mix', 'Ôn tập tổng hợp'),
      title: p.title,
      context: p.context,
      paragraphs: p.paragraphs,
      guideSentences: [],
      questions: p.questions,
    })
  }

  return items.sort((a, b) => a.exercise - b.exercise)
}

export function ReadingTab({
  shard,
  item,
  onItem,
}: {
  shard: ChapterShard
  item?: string
  onItem?: (item: string | undefined) => void
}) {
  const t = useT()
  const showFurigana = useReadingFurigana()
  const furiganaMap = useReadingFuriganaMap(showFurigana)

  const exercises = useMemo(() => buildExercises(shard), [shard])
  const current = useMemo(
    () => exercises.find((e) => e.key === item) ?? exercises[0],
    [exercises, item],
  )

  const shardGrammar = useMemo(() => {
    const map = new Map<string, GrammarPoint>()
    for (const g of shard.grammar) map.set(g.id, g)
    return map
  }, [shard.grammar])

  const annotations = useMemo(
    () => [...shard.reading.breakdowns, ...(current?.guideSentences ?? [])],
    [shard.reading.breakdowns, current?.guideSentences],
  )

  if (!current) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        {L('No reading passages in this chapter.', 'Bài này chưa có bài đọc nào.')}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="max-w-full overflow-x-auto">
          <SegmentedTabs aria-label={L('Reading exercises', 'Bài tập đọc hiểu')}>
            {exercises.map((ex) => (
              <SegmentedTab
                key={ex.key}
                active={ex.key === current.key}
                onClick={() => onItem?.(ex.key)}
                className="whitespace-nowrap"
              >
                {ex.label}
              </SegmentedTab>
            ))}
          </SegmentedTabs>
        </div>

        <Button
          variant={showFurigana ? 'secondary' : 'outline'}
          size="sm"
          aria-pressed={showFurigana}
          onClick={() => setReadingFurigana(!showFurigana)}
        >
          {showFurigana ? L('Furigana: On', 'Furigana: Bật') : L('Furigana: Off', 'Furigana: Tắt')}
        </Button>
      </div>

      {(current.title || current.context) && (
        <section className="space-y-3 rounded-lg border bg-card p-4">
          <div className="space-y-1">
            {current.context && (
              <Badge variant="outline" className="rounded-md font-normal">
                {t(current.context.type)}
              </Badge>
            )}
            {current.title && (
              <h2 className="text-lg font-semibold">{t(current.title)}</h2>
            )}
          </div>

          {current.context && (
            <dl className="grid gap-3 text-sm leading-relaxed sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  {L('Situation', 'Tình huống')}
                </dt>
                <dd className="mt-1 break-words">{t(current.context.situation)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground uppercase">
                  {L('Read For', 'Mục tiêu đọc')}
                </dt>
                <dd className="mt-1 break-words">{t(current.context.focus)}</dd>
              </div>
            </dl>
          )}
        </section>
      )}

      <section className="rounded-lg border bg-card p-4">
        <ReadingPassage
          key={current.key}
          paragraphs={current.paragraphs}
          annotations={annotations}
          chapter={shard.chapter}
          shardGrammar={shardGrammar}
          furiganaMap={furiganaMap}
          showFurigana={showFurigana}
        />
      </section>

      {current.questions.length > 0 && (
        <div className="space-y-3">
          {current.questions.map((q, idx) => (
            <QuestionCard
              key={`${current.key}-q-${idx}`}
              number={current.questions.length > 1 ? idx + 1 : undefined}
              question={q}
              furiganaMap={furiganaMap}
              showFurigana={showFurigana}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function QuestionCard({
  number,
  question,
  furiganaMap,
  showFurigana,
}: {
  number?: number
  question: ReadingQuestionItem
  furiganaMap: ReadingFuriganaMap | null
  showFurigana: boolean
}) {
  const t = useT()
  const [choice, setChoice] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)

  if (question.answer === null) return null

  const isCorrect = choice === question.answer
  const showAnswer = revealed || isCorrect

  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {L('Check Your Understanding', 'Kiểm tra đọc hiểu')}
          {number !== undefined ? L(` · Question ${number}`, ` · Câu ${number}`) : ''}
        </h3>
        {!showAnswer && (
          <Button variant="outline" size="xs" onClick={() => setRevealed(true)}>
            {L('Reveal Answer', 'Xem đáp án')}
          </Button>
        )}
      </div>

      <p lang="ja" className="text-base leading-[2.2] font-medium break-words">
        <ReadingText text={question.jp} map={furiganaMap} show={showFurigana} />
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {question.options.map((label, i) => {
          const optNum = i + 1
          const picked = choice === optNum
          const correctOpt = optNum === question.answer
          return (
            <button
              key={i}
              type="button"
              aria-pressed={picked}
              onClick={() => setChoice(optNum)}
              className={cn(
                'fx flex items-baseline gap-2 rounded-md border px-3 py-2 text-left text-sm leading-loose transition-colors duration-100',
                picked && correctOpt && 'border-2 border-foreground bg-muted font-medium',
                picked && !correctOpt && 'border-2 border-dashed border-foreground',
                !picked && showAnswer && correctOpt && 'border-2 border-foreground',
                !picked && !(showAnswer && correctOpt) && 'bg-background',
              )}
            >
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {String.fromCharCode(97 + i)}.
              </span>
              <span lang="ja" className="min-w-0 break-words">
                <ReadingText text={label} map={furiganaMap} show={showFurigana} />
              {(picked || showAnswer) && correctOpt ? ' ✓' : picked ? ' ✕' : ''}
            </span>
            </button>
          )
        })}
      </div>

      {(choice !== null || revealed) && (
        <div role="status" className="space-y-1.5 rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
          {choice !== null && (
            <p className="font-medium">
              {isCorrect
                ? L('Correct.', 'Chính xác.')
                : L(
                    'Not quite. Recheck the clues in the passage, or reveal the answer.',
                    'Chưa đúng. Hãy xem lại gợi ý trong bài hoặc mở đáp án.',
                  )}
            </p>
          )}
          {showAnswer && (
            <>
              {choice === null && (
                <p className="font-medium">
                  {L(
                    `Answer: ${String.fromCharCode(96 + question.answer)}.`,
                    `Đáp án: ${String.fromCharCode(96 + question.answer)}.`,
                  )}
                </p>
              )}
              <p className="text-muted-foreground">{t(question.explanation)}</p>
            </>
          )}
        </div>
      )}
    </section>
  )
}
