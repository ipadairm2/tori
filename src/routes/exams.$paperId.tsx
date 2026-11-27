import { createFileRoute, notFound } from '@tanstack/react-router'
import { loadExamManifest, loadExamPaper, toriJson } from '@/lib/tori/loader'
import type { ExamFuriganaMap, ExamSectionCode } from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { ExamShell } from '@/components/exams/ExamShell'
import { ExamRunner } from '@/components/exams/ExamRunner'

export const Route = createFileRoute('/exams/$paperId')({
  validateSearch: (s: Record<string, unknown>) => ({
    section: String(s.section ?? 'vocab'),
    drill: String(s.drill ?? '') === 'true',
  }),
  loader: async ({ params }) => {
    const manifest = await loadExamManifest()
    if (!manifest.some((p) => p.id === params.paperId)) throw notFound()
    const [paper, furiganaMap] = await Promise.all([
      loadExamPaper(params.paperId),
      toriJson<ExamFuriganaMap>('exams/exam-furigana.json.gz'),
    ])
    return { paper, furiganaMap }
  },
  component: PaperPage,
})
function PaperPage() {
  const { paper, furiganaMap } = Route.useLoaderData(),
    { section: raw, drill } = Route.useSearch(),
    navigate = Route.useNavigate()
  const section =
    paper.sectionMeta.find((s) => s.code === raw)?.code ??
    paper.sectionMeta[0]?.code ??
    'vocab'
  return (
    <ExamShell title={L('Exam Paper', 'Đề thi')}>
      <ExamRunner
        key={`${paper.id}:${section}:${drill}`}
        paper={paper}
        section={section}
        drill={drill}
        furiganaMap={furiganaMap}
        onSectionChange={(next: ExamSectionCode) =>
          void navigate({ search: { section: next, drill: false } })
        }
      />
    </ExamShell>
  )
}
