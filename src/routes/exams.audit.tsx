import { createFileRoute } from '@tanstack/react-router'
import { toriJson } from '@/lib/tori/loader'
import type {
  ExamAudit202607,
  ExamFuriganaMap,
  ExamSectionCode,
} from '@/lib/tori/exam-types'
import { ExamShell } from '@/components/exams/ExamShell'
import { Audit202607View } from '@/components/exams/Audit202607View'

export const Route = createFileRoute('/exams/audit')({
  validateSearch: (s: Record<string, unknown>) => ({
    section: ['vocab', 'grammar', 'reading', 'listening'].includes(
      String(s.section),
    )
      ? (String(s.section) as ExamSectionCode)
      : ('vocab' as ExamSectionCode),
  }),
  loader: async () => {
    const [audit, furiganaMap] = await Promise.all([
      toriJson<ExamAudit202607>('exams/jlpt-2026-07-audit.json.gz'),
      toriJson<ExamFuriganaMap>('exams/exam-furigana.json.gz'),
    ])
    return { audit, furiganaMap }
  },
  component: AuditPage,
})
function AuditPage() {
  const { audit, furiganaMap } = Route.useLoaderData(),
    { section } = Route.useSearch(),
    navigate = Route.useNavigate()
  return (
    <ExamShell title="07/2026 Audit">
      <Audit202607View
        audit={audit}
        furiganaMap={furiganaMap}
        section={section}
        onSectionChange={(next) => void navigate({ search: { section: next } })}
      />
    </ExamShell>
  )
}
