import { createFileRoute, Link } from '@tanstack/react-router'
import { loadExamManifest } from '@/lib/tori/loader'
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
    <ExamShell title="JLPT Exams">
      <div className="grid gap-2 sm:grid-cols-2">
        <Link
          preload={false}
          to="/exams/critical"
          search={{ tab: 'overview', sub: '' }}
          className="rounded-lg border p-3 hover:bg-muted/50"
        >
          <h2 className="font-medium">Critical Revision · December 2026</h2>
          <p className="text-sm text-muted-foreground">
            Grammar, Kanji, Vocabulary & Sprint Days
          </p>
        </Link>
        <Link
          preload={false}
          to="/exams/plan"
          className="rounded-lg border p-3 hover:bg-muted/50"
        >
          <h2 className="font-medium">Study Plan</h2>
          <p className="text-sm text-muted-foreground">
            Roadmap, Pacing & Weakness Radar
          </p>
        </Link>
        <Link
          preload={false}
          to="/exams/audit"
          search={{ section: 'vocab' }}
          className="rounded-lg border p-3 hover:bg-muted/50"
        >
          <h2 className="font-medium">07/2026 Audit</h2>
          <p className="text-sm text-muted-foreground">
            Recall Checklist & Exam Takeaways
          </p>
        </Link>
        <Link
          preload={false}
          to="/exams/mistakes"
          search={{ section: '' }}
          className="rounded-lg border p-3 hover:bg-muted/50"
        >
          <h2 className="font-medium">
            Mistake Notebook · {Object.keys(mistakes).length}
          </h2>
          <p className="text-sm text-muted-foreground">
            Saved Questions & Spaced Retries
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
                ? 'Official Past Paper'
                : 'VDJ Mock'}
            </Badge>
            <h2 className="text-lg font-semibold">{t(paper.title)}</h2>
            <p className="text-sm text-muted-foreground">{t(paper.subtitle)}</p>
            <p className="text-xs text-muted-foreground">
              {paper.totalQuestions} Questions · ~{paper.recommendedMinutes}m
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
