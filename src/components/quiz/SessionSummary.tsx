import { Link } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { SyncStatusInline } from '@/components/sync/SyncStatusInline'
import { Button } from '@/components/ui/button'
import { FORM_LABELS, type ConjugationForm } from '@/lib/conjugation'
import { L } from '@/lib/lang'
import type { Question } from '@/lib/quiz/engine'

export interface QuestionResult {
  question: Question
  given: string
  correct: boolean
}

export function SessionSummary({
  results,
  onRetry,
  chapters,
}: {
  results: QuestionResult[]
  onRetry: () => void
  chapters: number[]
}) {
  const correct = results.filter((r) => r.correct).length
  const pct = results.length > 0 ? Math.round((correct / results.length) * 100) : 0

  const byForm = new Map<ConjugationForm, { correct: number; total: number }>()
  for (const r of results) {
    const s = byForm.get(r.question.form) ?? { correct: 0, total: 0 }
    s.total += 1
    if (r.correct) s.correct += 1
    byForm.set(r.question.form, s)
  }
  const missed = results.filter((r) => !r.correct)

  return (
    <div className="quiz-enter space-y-6">
      <div className="rounded-lg border p-4 text-center">
        <div className="text-4xl font-semibold">{pct}%</div>
        <div className="mt-1 text-sm text-muted-foreground">
          {L(`${correct} of ${results.length} correct`, `Đúng ${correct}/${results.length} câu`)}
        </div>
        {/* the auto-sync fires right when this screen appears — show it */}
        <SyncStatusInline className="mt-2 justify-center" />
      </div>

      <section>
        <h2 className="mb-2 text-sm font-medium">{L('By conjugation', 'Theo thể chia')}</h2>
        <ul className="space-y-1 text-sm">
          {[...byForm.entries()].map(([form, s]) => (
            <li key={form} className="flex items-center justify-between border-b border-border/60 py-1">
              <span>{FORM_LABELS[form].label}</span>
              <span className="text-muted-foreground">
                {s.correct}/{s.total}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {missed.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium">{L('Worth reviewing', 'Cần ôn lại')}</h2>
          <ul className="space-y-1 text-sm">
            {missed.map((r, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 border-b border-border/60 py-1">
                <EntityPreview target={{ kind: 'verb', id: r.question.verb.id, prefill: r.question.verb }}>
                  <Link
                    to="/verbs/$verbId"
                    params={{ verbId: r.question.verb.id }}
                    lang="ja"
                    className="text-base text-primary underline-offset-2 hover:underline"
                  >
                    {r.question.verb.kanji}
                  </Link>
                </EntityPreview>
                <span className="text-muted-foreground">
                  {FORM_LABELS[r.question.form].label} →{' '}
                  <span lang="ja">{r.question.answer.kanji}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetry}>{L('Same Settings Again', 'Làm lại cài đặt cũ')}</Button>
        <Button variant="outline" asChild>
          <Link to="/quiz" search={{ chapters: chapters.join(',') || undefined }}>
            {L('Change Settings', 'Đổi cài đặt')}
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/progress">{L('View Progress', 'Xem tiến độ')}</Link>
        </Button>
      </div>
    </div>
  )
}
