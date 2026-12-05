import { createFileRoute, Link } from '@tanstack/react-router'
import { loadExamManifest } from '@/lib/tori/loader'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import { attemptKey, useExamStore } from '@/lib/exams/store'
import { SECTION_LABELS } from '@/lib/exams/scoring'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ExamShell } from '@/components/exams/ExamShell'

export const Route = createFileRoute('/exams/')({
  loader: loadExamManifest,
  component: ExamsPage,
})

function ExamsPage() {
  const manifest = Route.useLoaderData(),
    t = useT()
  const { attempts, mistakes } = useExamStore((s) => s)
  return (
    <ExamShell title={L('JLPT Exams', 'Đề thi JLPT')}>
      <div className="indexed grid gap-2 sm:grid-cols-2">
        <Link
          preload={false}
          to="/cheatsheet/n4-cram"
          className="fx rounded-lg border p-3 sm:col-span-2"
        >
          <h2 className="font-medium">
            {L('JLPT N4 One-Day Cram Sheet', 'Ôn tập cấp tốc JLPT N4 trong 1 ngày')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {L(
              'All 189 Grammar · 166 Kanji · Full N4 Vocab & Exam Survival Kit',
              '189 ngữ pháp · 166 Kanji · toàn bộ từ vựng N4 & cẩm nang cấp tốc',
            )}
          </p>
        </Link>
        <Link
          preload={false}
          to="/exams/critical"
          search={{ tab: 'overview', sub: '' }}
          className="fx rounded-lg border p-3"
        >
          <h2 className="font-medium">
            {L('Critical Revision · December 2026', 'Ôn trọng tâm · Tháng 12/2026')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {L(
              'Grammar, Kanji, Vocabulary & Sprint Days',
              'Ngữ pháp, Kanji, Từ vựng & chặng nước rút',
            )}
          </p>
        </Link>
        <Link
          preload={false}
          to="/exams/plan"
          className="fx rounded-lg border p-3"
        >
          <h2 className="font-medium">{L('Study Plan', 'Lộ trình học')}</h2>
          <p className="text-sm text-muted-foreground">
            {L(
              'Roadmap, Pacing & Weakness Radar',
              'Lộ trình, phân bổ thời gian & điểm yếu',
            )}
          </p>
        </Link>
        <Link
          preload={false}
          to="/exams/audit"
          search={{ section: 'vocab' }}
          className="fx rounded-lg border p-3"
        >
          <h2 className="font-medium">{L('07/2026 Audit', 'Rà soát 07/2026')}</h2>
          <p className="text-sm text-muted-foreground">
            {L(
              'Recall Checklist & Exam Takeaways',
              'Danh sách kiểm tra & điểm cần nhớ',
            )}
          </p>
        </Link>
        <Link
          preload={false}
          to="/exams/mistakes"
          search={{ section: '' }}
          className="fx rounded-lg border p-3"
        >
          <h2 className="font-medium">
            {L('Mistake Notebook', 'Sổ lỗi sai')} · {Object.keys(mistakes).length}
          </h2>
          <p className="text-sm text-muted-foreground">
            {L(
              'Saved Questions & Spaced Retries',
              'Câu đã lưu & ôn lại cách quãng',
            )}
          </p>
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {manifest.map((paper) => (
          <article
            key={paper.id}
            className="min-w-0 space-y-3 rounded-lg border p-4"
          >
            <Badge variant="outline">
              {paper.kind === 'official_past'
                ? L('Official Past Paper', 'Đề thi thật các năm')
                : L('VDJ Mock', 'Đề thi thử VDJ')}
            </Badge>
            <h2 className="text-lg font-semibold">{t(paper.title)}</h2>
            <p className="text-sm text-muted-foreground">{t(paper.subtitle)}</p>
            <p className="text-xs text-muted-foreground">
              {L(`${paper.totalQuestions} Questions`, `${paper.totalQuestions} câu`)} · ~
              {L(`${paper.recommendedMinutes}m`, `${paper.recommendedMinutes} phút`)}
            </p>
            <div className="flex flex-wrap gap-2">
              {paper.sections.map((section) => {
                const score = attempts[attemptKey(paper.id, section)]?.lastScore
                return (
                  <Button
                    asChild
                    key={section}
                    variant="outline"
                    size="sm"
                    className="h-auto whitespace-normal py-2"
                  >
                    <Link
                      preload={false}
                      to="/exams/$paperId"
                      params={{ paperId: paper.id }}
                      search={{ section, drill: false }}
                    >
                      {t(SECTION_LABELS[section])}
                      {score ? ` · ${score.correct}/${score.total}` : ''}
                    </Link>
                  </Button>
                )
              })}
            </div>
          </article>
        ))}
      </div>
    </ExamShell>
  )
}
