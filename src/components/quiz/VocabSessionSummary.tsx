import { useWordGloss } from '@/components/verbs/word-gloss'
import { Link } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { SyncStatusInline } from '@/components/sync/SyncStatusInline'
import { Button } from '@/components/ui/button'
import { L } from '@/lib/lang'
import type { VocabQuestion } from '@/lib/quiz/vocab-engine'

export interface VocabQuestionResult {
  question: VocabQuestion
  given: string
  correct: boolean
}

const KIND_LABELS = {
  reading: L('Reading', 'Cách đọc'),
  recall: L('Recall', 'Nhớ từ'),
  meaning: L('Meaning', 'Nghĩa'),
  word: L('Word Match', 'Chọn từ'),
} as const

export function VocabSessionSummary({
  results,
  onRetry,
  chapters,
}: {
  results: VocabQuestionResult[]
  onRetry: () => void
  chapters: number[]
}) {
  const meaning = useWordGloss()
  const correct = results.filter((r) => r.correct).length
  const pct = results.length > 0 ? Math.round((correct / results.length) * 100) : 0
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

      {missed.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium">{L('Worth reviewing', 'Cần ôn lại')}</h2>
          <ul className="space-y-1 text-sm">
            {missed.map((r, i) => (
              <li
                key={i}
                className="flex flex-wrap items-baseline gap-x-3 border-b border-border/60 py-1"
              >
                {r.question.verb ? (
                  <EntityPreview target={{ kind: 'verb', id: r.question.word.id }}>
                    <Link
                      to="/verbs/$verbId"
                      params={{ verbId: r.question.word.id }}
                      lang="ja"
                      className="text-base text-primary underline-offset-2 hover:underline"
                    >
                      {r.question.word.kanji}
                    </Link>
                  </EntityPreview>
                ) : (
                  <EntityPreview
                    target={{ kind: 'vocab', id: r.question.word.id, prefill: r.question.word }}
                  >
                    <Link
                      to="/vocab/$wordId"
                      params={{ wordId: r.question.word.id }}
                      lang="ja"
                      className="text-base text-primary underline-offset-2 hover:underline"
                    >
                      {r.question.word.kanji}
                    </Link>
                  </EntityPreview>
                )}
                <span lang="ja" className="text-muted-foreground">
                  {r.question.word.kana}
                </span>
                <span className="text-muted-foreground">
                  {KIND_LABELS[r.question.kind]} → {meaning(r.question.word, true)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetry}>{L('Same Settings Again', 'Làm lại cài đặt cũ')}</Button>
        <Button variant="outline" asChild>
          <Link to="/quiz/vocab" search={{ chapters: chapters.join(',') || undefined }}>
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
