import { createFileRoute } from '@tanstack/react-router'
import { toriJson } from '@/lib/tori/loader'
import type {
  CriticalPillar,
  CriticalRevisionData,
} from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { ExamShell } from '@/components/exams/ExamShell'
import { CriticalRevisionView } from '@/components/exams/CriticalRevisionView'

export const Route = createFileRoute('/exams/critical')({
  validateSearch: (s: Record<string, unknown>) => ({
    tab: ['overview', 'grammar', 'kanji', 'vocab'].includes(String(s.tab))
      ? (String(s.tab) as CriticalPillar)
      : ('overview' as CriticalPillar),
    sub: String(s.sub ?? ''),
  }),
  loader: () =>
    toriJson<CriticalRevisionData>('exams/critical-2026-12.json.gz'),
  component: CriticalPage,
})
function CriticalPage() {
  const data = Route.useLoaderData(),
    { tab, sub } = Route.useSearch(),
    navigate = Route.useNavigate()
  return (
    <ExamShell title={L('Critical Revision', 'Ôn trọng tâm')}>
      <CriticalRevisionView
        data={data}
        tab={tab}
        sub={sub}
        onChange={(next, nextSub) =>
          void navigate({ search: { tab: next, sub: nextSub } })
        }
      />
    </ExamShell>
  )
}
