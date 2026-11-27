import { createFileRoute } from '@tanstack/react-router'
import { loadExamManifest, toriJson } from '@/lib/tori/loader'
import type { ExamFuriganaMap } from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { ExamShell } from '@/components/exams/ExamShell'
import { MistakeNotebookView } from '@/components/exams/MistakeNotebookView'

export const Route = createFileRoute('/exams/mistakes')({
  validateSearch: (s: Record<string, unknown>) => ({
    section: ['vocab', 'grammar', 'reading', 'listening'].includes(
      String(s.section),
    )
      ? String(s.section)
      : '',
  }),
  loader: async () => {
    const [manifest, furiganaMap] = await Promise.all([
      loadExamManifest(),
      toriJson<ExamFuriganaMap>('exams/exam-furigana.json.gz'),
    ])
    return { manifest, furiganaMap }
  },
  component: MistakesPage,
})
function MistakesPage() {
  const { manifest, furiganaMap } = Route.useLoaderData(),
    { section } = Route.useSearch(),
    navigate = Route.useNavigate()
  return (
    <ExamShell title={L('Mistake Notebook', 'Sổ lỗi sai')}>
      <MistakeNotebookView
        manifest={manifest}
        furiganaMap={furiganaMap}
        section={section}
        onSectionChange={(next) => void navigate({ search: { section: next } })}
      />
    </ExamShell>
  )
}
