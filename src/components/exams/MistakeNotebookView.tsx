import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type {
  ExamFuriganaMap,
  ExamManifestItem,
  ExamPaper,
  ExamSectionCode,
} from '@/lib/tori/exam-types'
import { loadExamPaper } from '@/lib/tori/loader'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import { mistakeKey, useExamStore } from '@/lib/exams/store'
import { FORMAT_LABELS, SECTION_LABELS } from '@/lib/exams/scoring'
import { Button } from '@/components/ui/button'
import { SegmentedTabs, SegmentedTab } from '@/components/ui/segmented-tabs'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ExamText } from './ExamText'
import { QuestionBreakdown } from './QuestionBreakdown'

export function MistakeNotebookView({
  manifest,
  furiganaMap,
  section,
  onSectionChange,
}: {
  manifest: ExamManifestItem[]
  furiganaMap: ExamFuriganaMap
  section: string
  onSectionChange: (s: string) => void
}) {
  const t = useT(),
    { mistakes, clearMistake, showFurigana } = useExamStore((s) => s)
  const [open, setOpen] = useState<string | null>(null),
    [remove, setRemove] = useState<string | null>(null)
  const [paper, setPaper] = useState<ExamPaper | null>(null),
    [error, setError] = useState('')
  const [retry, setRetry] = useState(0),
    [limit, setLimit] = useState(36)
  const entries = Object.values(mistakes)
    .filter((e) => !section || e.section === section)
    .sort((a, b) => b.updatedAt - a.updatedAt)
  const groups = [...new Set(entries.map((e) => `${e.examId}:${e.section}`))]
  const active = open ? mistakes[open] : undefined
  const paperId = active?.examId
  useEffect(() => {
    let live = true
    setPaper(null)
    setError('')
    if (paperId && manifest.some((m) => m.id === paperId))
      loadExamPaper(paperId)
        .then((p) => {
          if (live) setPaper(p)
        })
        .catch((e) => {
          if (live) setError(String(e))
        })
    else if (paperId) setError(L('This Paper Is No Longer Available.', 'Đề thi này không còn khả dụng.'))
    return () => {
      live = false
    }
  }, [paperId, manifest, retry])
  const question = active
    ? paper?.sections[active.section]
        ?.flatMap((m) => m.questions)
        .find((q) => q.id === active.questionId)
    : undefined
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">
        {t({
          en: 'Mistake & Bookmark Notebook',
          vi: 'Sổ Lỗi Sai & Câu Đã Lưu',
        })}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t({
          en: 'Wrong and unanswered questions from submissions appear here. Two correct retries in a row retire a mistake; bookmarks stay until removed.',
          vi: 'Câu sai và bỏ trống khi nộp bài được lưu tại đây. Trả lời đúng hai lần liên tiếp để xóa lỗi; câu đánh dấu được giữ lại.',
        })}
      </p>
      <SegmentedTabs
        className="flex w-fit max-w-full flex-wrap"
        aria-label={L('Mistake Sections', 'Phần thi có lỗi sai')}
      >
        {['', 'vocab', 'grammar', 'reading', 'listening'].map((s) => (
          <SegmentedTab
            key={s}
            active={section === s}
            onClick={() => {
              onSectionChange(s)
              setLimit(36)
            }}
          >
            {s ? t(SECTION_LABELS[s as ExamSectionCode]) : L('All Sections', 'Tất cả phần')}
          </SegmentedTab>
        ))}
      </SegmentedTabs>
      <div className="flex flex-wrap gap-2">
        {groups.map((group) => {
          const entry = entries.find(
            (e) => `${e.examId}:${e.section}` === group,
          )!
          return manifest.some((m) => m.id === entry.examId) ? (
            <Button
              key={group}
              asChild
              size="sm"
              variant="outline"
              className="h-auto whitespace-normal py-2"
            >
              <Link
                preload={false}
                to="/exams/$paperId"
                params={{ paperId: entry.examId }}
                search={{ section: entry.section, drill: true }}
              >
                {L('Retry Mistakes', 'Làm lại câu sai')} · {entry.examId} ·{' '}
                {t(SECTION_LABELS[entry.section])}
              </Link>
            </Button>
          ) : null
        })}
      </div>
      {!entries.length && (
        <p className="rounded-lg border p-4 text-sm text-muted-foreground">
          {L('Your Mistake Notebook Is Empty.', 'Sổ lỗi sai đang trống.')}
        </p>
      )}
      {entries.slice(0, limit).map((e) => {
        const key = mistakeKey(e.examId, e.section, e.questionId)
        return (
          <article key={key} className="space-y-3 rounded-lg border p-3">
            <p className="text-sm font-medium">
              {t(manifest.find((m) => m.id === e.examId)?.title) || e.examId} ·{' '}
              {t(SECTION_LABELS[e.section])}
            </p>
            <p className="text-xs text-muted-foreground">
              {e.questionId} · {t(FORMAT_LABELS[e.format])} ·{' '}
              {L(`${e.wrongCount} Wrong`, `Sai ${e.wrongCount} lần`)} ·{' '}
              {L(`Streak ${e.correctStreak}/2`, `Chuỗi đúng ${e.correctStreak}/2`)}
              {e.bookmarked ? L(' · Bookmarked', ' · Đã lưu') : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                aria-expanded={open === key}
                onClick={() => setOpen(open === key ? null : key)}
              >
                {open === key ? L('Hide Solution', 'Ẩn lời giải') : L('Review Solution', 'Xem lời giải')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRemove(key)}>
                {L('Remove', 'Xóa')}
              </Button>
            </div>
            {open === key &&
              (error ? (
                <div role="alert" className="text-sm">
                  {error}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setRetry((v) => v + 1)}
                  >
                    {L('Retry', 'Thử lại')}
                  </Button>
                </div>
              ) : question ? (
                <div className="space-y-3">
                  <p>
                    <ExamText
                      text={question.promptJa}
                      furiganaMap={furiganaMap}
                      showFurigana={showFurigana}
                    />
                  </p>
                  <QuestionBreakdown
                    question={question}
                    furiganaMap={furiganaMap}
                    showFurigana={showFurigana}
                  />
                </div>
              ) : (
                <p role="status" className="text-sm">
                  {L('Loading…', 'Đang tải…')}
                </p>
              ))}
          </article>
        )
      })}
      {limit < entries.length && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setLimit((n) => n + 36)}
        >
          {L('Load More', 'Tải thêm')}
        </Button>
      )}
      <Dialog
        open={remove !== null}
        onOpenChange={(v) => {
          if (!v) setRemove(null)
        }}
      >
        <DialogContent>
          <DialogTitle>{L('Remove Saved Question?', 'Xóa câu đã lưu?')}</DialogTitle>
          <DialogDescription>
            {L(
              'Remove this mistake and its bookmark from the notebook. Attempt history remains.',
              'Xóa câu sai và dấu lưu này khỏi sổ. Lịch sử làm bài vẫn được giữ.',
            )}
          </DialogDescription>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemove(null)}>
              {L('Cancel', 'Hủy')}
            </Button>
            <Button
              onClick={() => {
                if (remove) clearMistake(remove)
                setRemove(null)
              }}
            >
              {L('Remove', 'Xóa')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
