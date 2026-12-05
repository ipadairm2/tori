import type { ExamFuriganaMap, ExamQuestion } from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { useGrammarIndex } from '@/lib/tori/grammar-index'
import { GrammarRefChip } from '@/components/course/GrammarRef'
import { Badge } from '@/components/ui/badge'
import { ExamText } from './ExamText'

export function QuestionBreakdown({
  question: q,
  selectedIndex,
  furiganaMap,
  showFurigana,
}: {
  question: ExamQuestion
  selectedIndex?: number
  furiganaMap: ExamFuriganaMap
  showFurigana: boolean
}) {
  const t = useT(),
    gloss = useGloss(),
    s = q.solution
  const grammarIndex = useGrammarIndex()
  const text = (value: string) => (
    <ExamText
      text={value}
      furiganaMap={furiganaMap}
      showFurigana={showFurigana}
    />
  )
  return (
    <div
      className="space-y-3 rounded-md border bg-muted/30 p-3 text-sm"
      data-testid="question-breakdown"
    >
      <Badge variant="outline">
        {selectedIndex === undefined
          ? L('Answer', 'Đáp án')
          : selectedIndex === q.answerIndex
            ? L('Correct', 'Đúng')
            : L('Incorrect', 'Sai')}{' '}
        · {q.answerIndex + 1}
      </Badge>
      <p>{t(s.translation)}</p>
      {s.starAssembly && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {s.starAssembly.order.map((idx, slot) => (
              <span lang="ja" key={slot} className="rounded border px-2 py-1">
                {idx + 1}. {q.choices[idx]}
                {slot === s.starAssembly?.starSlot ? ' ★' : ''}
              </span>
            ))}
          </div>
          <p>{text(s.starAssembly.completedJa)}</p>
        </div>
      )}
      <p className="whitespace-pre-line">{t(s.explanation)}</p>
      {s.evidenceQuote && (
        <blockquote className="border-l-2 pl-3">
          {text(s.evidenceQuote)}
        </blockquote>
      )}
      <ol className="space-y-2">
        {q.choices.map((c, i) => (
          <li key={i} className="border-t pt-2">
            <span lang="ja" className="font-medium">
              {i + 1}. {c}
            </span>
            {i === q.answerIndex && ' ✓'}
            <p className="text-muted-foreground">{t(s.choiceNotes[i])}</p>
          </li>
        ))}
      </ol>
      {s.trap && <p className="border-l-2 pl-3">{t(s.trap)}</p>}
      {s.keyWords?.map((kw, i) => (
        <p key={i}>
          <span lang="ja">
            <ruby>
              {kw.kanji}
              <rt>{kw.kana}</rt>
            </ruby>
          </span>{' '}
          {gloss === 'vi' && kw.hanviet ? `${kw.hanviet} · ` : ''}
          {t(kw.meaning)}
        </p>
      ))}
      {s.grammarIds?.length ? (
        <div className="space-y-1.5 border-t pt-2">
          <div className="text-xs font-medium text-muted-foreground">
            {L('Grammar', 'Ngữ pháp')}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {s.grammarIds.map((id) => (
              <GrammarRefChip key={id} id={id} index={grammarIndex} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
