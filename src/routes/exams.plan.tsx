import { createFileRoute } from '@tanstack/react-router'
import { toriJson } from '@/lib/tori/loader'
import type { StudyPlanData } from '@/lib/tori/exam-types'
import { ExamShell } from '@/components/exams/ExamShell'
import { StudyRoadmapView } from '@/components/exams/StudyRoadmapView'

export const Route = createFileRoute('/exams/plan')({
  loader: () => toriJson<StudyPlanData>('exams/study-plan.json.gz'),
  component: PlanPage,
})
function PlanPage() {
  return (
    <ExamShell title="Study Plan">
      <StudyRoadmapView plan={Route.useLoaderData()} />
    </ExamShell>
  )
}
